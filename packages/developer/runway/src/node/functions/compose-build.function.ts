/**
 * Stackra file contract:
 * Purpose: `composeBuild(context, options)`, `stackra runway compose build` (loop 1 step 10, STA-3273): builds the
 *          group's app image from the clean export in `.stackra/build/app/`, in four steps, all on the host's Docker:
 *          1. writes the runtime config (`runtimeConfigOf`) and the builder Dockerfile (`builderDockerfileOf`, the
 *             engine release pinned by SHA-256 for the host's architecture) into the environment's folder;
 *          2. builds the builder image, then runs it twice over the build folder:
 *             - the install, with no Docker socket and as the invoking user (`--user <uid>:<gid>`, so on Linux the
 *               host files stay the operator's): `pnpm install --prod --frozen-lockfile` against the folder's
 *               lockfile subset (every transitive package with its integrity hash, review H3), into a real, hoisted
 *               `node_modules`, with the package store in the container's `/tmp` so it never reaches the image;
 *             - the engine's image build, with the build folder mounted read-only (it copies the folder inside the
 *               container and builds there) and no Docker socket: it pushes the engine image to a throwaway registry
 *               (`registry:2.8.3`, pinned) that publishes no port, and the host pulls from a read-only twin on the
 *               loopback interface, then removes both (re-review R-M2: no container holds the socket);
 *             both with the engine's telemetry off (`DISABLE_ENCORE_TELEMETRY=1`, review M1);
 *          3. reads that image's variables, working folder and entrypoint, writes the app Dockerfile
 *             (`imageDockerfileOf`: multi-stage, non-root, health check on `/healthz`) and builds the app image;
 *          4. removes the engine image (the app image holds all it needs) and records the app image's tag and id in
 *             `image.json`, which the render pins.
 *          A group of several service members gets steps 2 (the engine's build) to 4 once per member, the engine
 *          hosting that member alone (`--services <engine service> --gateways api-gateway`), so each member runs in its
 *          own process with its own database connection, scheduler and queue worker; `image.json` records each
 *          member's image under `services`, by member key (STA-3273, R4-H1). One install serves every member. Each app
 *          image bakes in the member it boots (`STACKRA_HOSTED_SERVICES=<member key>`, `STACKRA_HOSTING=compose`), so
 *          a run without Runway's file cannot host every bundled member (R4-M1). The host pulls each engine image by
 *          the digest the push left, read in the engine-build container straight after the push, from a repository
 *          name no one can guess, and checks the pulled image carries that digest (R3b-L2). The registry the engine
 *          pushes to publishes no port on the host; the host pulls from a second one over the same storage, mounted
 *          read-only, on a random loopback port, so no one on the host can push in between (round 7).
 *          The tag is a content hash of the build folder (its lockfile included, its `node_modules` left out), the
 *          runtime config and the engine; the frozen install makes the same export install the same packages.
 *          A new build removes the environment's `pin.json`, so `up` runs it.
 * Boundary: runs `docker` through the given runner and writes only under the environment's folder and the build
 *           folder's `node_modules`. The engine and its daemon run only inside the builder container, never on the
 *           host; no container sees the Docker socket. The registry container and its pulled tag are removed whatever
 *           happens. No secret is read or written: the runtime config holds names. It
 *           throws `RunwayUnresolvedError` for an engine version or architecture Runway has no pinned release for.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10 and rulings 1 and 3 (the engine is hidden; `.stackra/` is
 *                     the build folder); ADR 0517 (decision 4); the spike report's "What step 10 needs".
 */
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { COMPOSE_IMAGES } from "#core/constants/compose-images.constant";
import { ENGINE_RELEASES } from "#core/constants/engine-releases.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { builderDockerfileOf } from "#core/functions/builder-dockerfile-of.function";
import { composeMembersOf } from "#core/functions/compose-members-of.function";
import { imageDockerfileOf } from "#core/functions/image-dockerfile-of.function";
import { runtimeConfigOf } from "#core/functions/runtime-config-of.function";
import { prepareComposeFolder } from "#node/functions/prepare-compose-folder.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { ComposeContext } from "#node/types/compose-context.type";
import type { ComposeMember } from "#core/types/compose-member.type";
import type { ComposeImage } from "#node/types/compose-image.type";

/** The registry's port inside its own container, which the engine-build container shares. */
const REGISTRY_PORT = 5000;

/** What the build folder's own install adds; left out of the content hash. */
const INSTALL_ENTRIES = new Set(["node_modules"]);

/** The engine's documented switch that turns its CLI telemetry off; needs no daemon, unlike `telemetry disable`. */
const NO_TELEMETRY = "DISABLE_ENCORE_TELEMETRY=1";

/**
 * `--user <uid>:<gid>`: `user` when given (the SSH user's on a remote host, STA-3273), else the invoking user's, where
 * the platform has one (not on Windows).
 */
function userFlag(user?: string): string[] {
  if (user !== undefined) return ["--user", user];
  const uid = process.getuid?.();
  const gid = process.getgid?.();
  return uid === undefined || gid === undefined ? [] : ["--user", `${uid}:${gid}`];
}

/** The line the engine-build container prints with the digest it pushed, read straight after the push. */
const PUSHED_DIGEST = /^STACKRA_PUSHED_DIGEST (sha256:[\da-f]{64})$/m;

/** The manifest types a registry may answer for the pushed image: an index or a single manifest, OCI or Docker. */
const MANIFEST_TYPES = [
  "application/vnd.oci.image.index.v1+json",
  "application/vnd.oci.image.manifest.v1+json",
  "application/vnd.docker.distribution.manifest.list.v2+json",
  "application/vnd.docker.distribution.manifest.v2+json",
].join(",");

/**
 * The command, run in the engine-build container straight after the push, that prints the digest the registry holds
 * for `repository:tag` (`STACKRA_PUSHED_DIGEST sha256:…`) and fails without one.
 */
function digestCommand(repository: string, tag: string): string {
  const script = [
    `fetch("http://localhost:${REGISTRY_PORT}/v2/${repository}/manifests/${tag}",`,
    `{method:"HEAD",headers:{accept:"${MANIFEST_TYPES}"}})`,
    '.then((r)=>{const d=r.headers.get("docker-content-digest");',
    'if(!r.ok||!d){console.error("no digest for the pushed image");process.exit(1)}',
    'console.log("STACKRA_PUSHED_DIGEST "+d)},()=>process.exit(1))',
  ].join("");
  return `node -e '${script}'`;
}

/** The engine image variables the app image keeps: the engine's own (`ENCORE_*`); the base sets the rest. */
const ENGINE_VARIABLE = /^ENCORE_[A-Z_]+$/;

/** Every file under `folder` except the install, relative and sorted, for the content hash. */
function exportFiles(root: string, folder: string, out: string[]): void {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (folder === root && INSTALL_ENTRIES.has(entry.name)) continue;
    const path = join(folder, entry.name);
    if (entry.isDirectory()) exportFiles(root, path, out);
    else if (entry.isFile()) out.push(relative(root, path));
  }
}

/** The engine's Linux target for Docker's architecture name. */
function targetOf(architecture: string): "linux_arm64" | "linux_amd64" | undefined {
  if (architecture === "aarch64" || architecture === "arm64") return "linux_arm64";
  if (architecture === "x86_64" || architecture === "amd64") return "linux_amd64";
  return undefined;
}

/**
 * Builds the app image and records it.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @param options - the runner `docker` goes through, a line logger, the `<uid>:<gid>` the install runs as (the SSH
 *                  user's when the runner reaches a remote host; this process's when absent) and, for tests, the clock.
 * @returns the record written to `image.json`.
 * @throws RunwayUnresolvedError for an engine version or host architecture with no pinned release.
 * @example
 * await composeBuild(readComposeContext(root, "production"), { run: runProgram, log: console.log });
 * // { reference: "stackra-acme:1a2b3c4d5e6f", id: "sha256:…", engine: "1.58.10", target: "linux_arm64", … }
 */
export async function composeBuild(
  context: ComposeContext,
  options: {
    readonly run: CommandRunner;
    readonly log: (line: string) => void;
    readonly user?: string;
    readonly now?: () => Date;
  },
): Promise<ComposeImage> {
  const { run, log } = options;
  const { facts, deployDir, buildDir, project } = context;
  const architecture = (await run("docker", ["info", "--format", "{{.Architecture}}"], {})).trim();
  const target = targetOf(architecture);
  const checksum =
    target === undefined ? undefined : ENGINE_RELEASES.checksums[facts.engine]?.[target];
  if (target === undefined || checksum === undefined)
    throw new RunwayUnresolvedError(
      `no pinned runtime engine release for ${facts.engine} on ${architecture} (known: ${Object.keys(ENGINE_RELEASES.checksums).join(", ")} on linux arm64 and amd64)`,
    );

  // 1. The runtime config and the builder Dockerfile.
  prepareComposeFolder(context);
  const dockerfiles = join(deployDir, COMPOSE_DEPLOY.dockerfilesFolder);
  const configPath = join(deployDir, COMPOSE_DEPLOY.runtimeConfigFile);
  const config = `${JSON.stringify(runtimeConfigOf({ ...context, facts }), null, 2)}\n`;
  writeFileSync(configPath, config);
  mkdirSync(dockerfiles, { recursive: true });
  writeFileSync(
    join(dockerfiles, "builder.Dockerfile"),
    builderDockerfileOf({
      nodeImage: COMPOSE_IMAGES.node,
      engineVersion: facts.engine,
      target,
      url: ENGINE_RELEASES.url.replace("{version}", facts.engine).replace("{target}", target),
      sha256: checksum,
    }),
  );

  // The tag: the export's files, the runtime config and the engine.
  const files: string[] = [];
  exportFiles(buildDir, buildDir, files);
  const hash = createHash("sha256");
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts the list made just above, which nothing else holds
  for (const file of files.sort())
    hash
      .update(file)
      .update("\0")
      .update(readFileSync(join(buildDir, file)));
  hash.update(config).update(facts.engine).update(target);
  const tag = hash.digest("hex").slice(0, 12);
  const builder = `stackra-${project}-builder:${facts.engine}-${target}`;

  // 2. The builder, then the install and the engine's image build inside it.
  log(`building the builder image ${builder}`);
  await run(
    "docker",
    ["build", "-q", "-t", builder, "-f", join(dockerfiles, "builder.Dockerfile"), dockerfiles],
    {},
  );
  log(`installing the locked production packages (frozen lockfile, no Docker socket)`);
  await run(
    "docker",
    [
      "run",
      "--rm",
      ...userFlag(options.user),
      "-e",
      "HOME=/tmp",
      "-e",
      "COREPACK_HOME=/tmp/corepack",
      "-e",
      NO_TELEMETRY,
      "-v",
      `${buildDir}:/app`,
      "-w",
      "/app",
      builder,
      "corepack",
      facts.packageManager,
      "install",
      "--prod",
      "--frozen-lockfile",
      "--ignore-scripts",
      "--config.node-linker=hoisted",
      // The store stays in the throwaway container's /tmp: inside the folder it would ship in the image (374 MB in
      // the two-service proof, STA-3273 round 4).
      "--store-dir=/tmp/pnpm-store",
    ],
    {},
  );
  /**
   * The engine image of `member` (the whole app when undefined), then the app image over it; the engine image is
   * removed once the app image exists. `baked` is the member key the app image boots (its `STACKRA_HOSTED_SERVICES`).
   */
  const buildImage = async (
    member: ComposeMember | undefined,
    baked: string | undefined,
    suffix: string,
  ): Promise<{ readonly reference: string; readonly id: string }> => {
    const engineImage = `stackra-${project}-${context.environment}${suffix}-engine:${tag}`;
    const reference = `stackra-${project}-${context.environment}${suffix}:${tag}`;
    // The engine's image build pushes to a throwaway registry; the host pulls from its read-only twin. No
    // container holds the Docker socket, so nothing the engine runs can reach the host's Docker (re-review R-M2).
    log(
      `building the engine image ${engineImage}${member === undefined ? "" : ` hosting ${member.member}`} from a copy of the build folder (no Docker socket)`,
    );
    // The push goes to a registry with no port on the host, so nothing on the host can reach it while the engine
    // pushes; the host then pulls from a second registry over the same storage, mounted read-only, on a random loopback
    // port, which refuses every push (round 7: the swap race closed, not only narrowed).
    const registry = `stackra-${project}-${context.environment}-registry`;
    const reader = `${registry}-read`;
    await run("docker", ["rm", "-f", "-v", reader], {}).catch(() => "");
    await run("docker", ["rm", "-f", "-v", registry], {}).catch(() => "");
    await run("docker", ["run", "-d", "--name", registry, COMPOSE_IMAGES.registry], {});
    // A repository name no one can guess, so nothing else on the host can push to it before the digest is read.
    const repository = `${randomUUID()}/${engineImage.slice(0, engineImage.indexOf(":"))}`;
    const pushed = `localhost:${REGISTRY_PORT}/${repository}:${tag}`;
    // One process per member: the engine bundles only the member's engine service and serves it through its gateway.
    const selection =
      member === undefined
        ? ""
        : ` --services ${member.service} --gateways ${COMPOSE_DEPLOY.gateway}`;
    let pulled = "";
    try {
      const output = await run(
        "docker",
        [
          "run",
          "--rm",
          // The registry's network namespace: `localhost:5000` is the registry, and the build still reaches the internet.
          "--network",
          `container:${registry}`,
          "-e",
          NO_TELEMETRY,
          "-v",
          `${buildDir}:/src:ro`,
          "-v",
          `${configPath}:/config/${COMPOSE_DEPLOY.runtimeConfigFile}:ro`,
          builder,
          "sh",
          "-ec",
          [
            "cp -a /src /work",
            "cd /work",
            `encore build docker --push --arch ${target.replace("linux_", "")} --base ${COMPOSE_IMAGES.node} --config /config/${COMPOSE_DEPLOY.runtimeConfigFile}${selection} ${pushed}`,
            // The digest the push left, read at once in the same container (R3b-L2).
            digestCommand(repository, tag),
          ].join(" && "),
        ],
        {},
      );
      const digest = PUSHED_DIGEST.exec(output)?.[1];
      if (digest === undefined)
        throw new RunwayUnresolvedError(
          `the engine image build printed no digest for ${engineImage}, so the host cannot pull it by digest`,
        );
      // The read-only registry the host pulls from: the push's storage, mounted read-only, on a random loopback port.
      await run(
        "docker",
        [
          "run",
          "-d",
          "--name",
          reader,
          "--volumes-from",
          `${registry}:ro`,
          "-p",
          `127.0.0.1::${REGISTRY_PORT}`,
          COMPOSE_IMAGES.registry,
        ],
        {},
      );
      const published =
        (await run("docker", ["port", reader, `${REGISTRY_PORT}/tcp`], {})).trim().split("\n")[0] ??
        "";
      // The host pulls by that digest, never by tag, and checks the image it got carries it (R3b-L2). The host's Docker
      // trusts a loopback registry over plain HTTP; the pulled image is tagged with the local name.
      pulled = `${published}/${repository}@${digest}`;
      await run("docker", ["pull", "-q", pulled], {});
      const digests = await run(
        "docker",
        ["image", "inspect", "--format", "{{json .RepoDigests}}", pulled],
        {},
      );
      if (!digests.includes(`@${digest}`))
        throw new RunwayUnresolvedError(
          `the engine image pulled for ${engineImage} does not carry the digest pushed (${digest})`,
        );
      log(`pulled the engine image by its pushed digest ${digest}`);
      await run("docker", ["tag", pulled, engineImage], {});
    } finally {
      if (pulled !== "") await run("docker", ["image", "rm", pulled], {}).catch(() => "");
      await run("docker", ["rm", "-f", "-v", reader], {}).catch(() => "");
      await run("docker", ["rm", "-f", "-v", registry], {}).catch(() => "");
    }

    // The app image, from the engine image's own settings.
    const engineConfig = JSON.parse(
      await run("docker", ["image", "inspect", "--format", "{{json .Config}}", engineImage], {}),
    ) as { Env?: string[]; WorkingDir?: string; Entrypoint?: string[] };
    const env = Object.fromEntries(
      (engineConfig.Env ?? [])
        .map(
          (line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)] as const,
        )
        .filter(([name]) => ENGINE_VARIABLE.test(name)),
    );
    const workdir = engineConfig.WorkingDir ?? "/workspace";
    const probes =
      member === undefined || facts.probes === undefined || facts.probes === member.member;
    writeFileSync(
      join(dockerfiles, "image.Dockerfile"),
      imageDockerfileOf({
        engineImage,
        nodeImage: COMPOSE_IMAGES.node,
        // The member this image boots, baked in, so a run without Runway's file cannot leave it unset and host every
        // bundled member on one connection (R4-M1); the self-hosted marker makes an unset list refuse to start.
        env:
          baked === undefined
            ? env
            : { ...env, STACKRA_HOSTED_SERVICES: baked, STACKRA_HOSTING: "compose" },
        workdir,
        entrypoint: engineConfig.Entrypoint ?? [],
        folders: ["/encore", workdir],
        port: COMPOSE_DEPLOY.containerPort,
        // A member that serves no probe routes is checked on the engine's own health route.
        healthPath: probes ? "/healthz" : COMPOSE_DEPLOY.engineHealthPath,
      }),
    );
    log(`building the app image ${reference} (multi-stage, non-root, health check)`);
    await run(
      "docker",
      ["build", "-q", "-t", reference, "-f", join(dockerfiles, "image.Dockerfile"), dockerfiles],
      {},
    );
    const id = (
      await run("docker", ["image", "inspect", "--format", "{{.Id}}", reference], {})
    ).trim();
    // The engine image is no longer needed; the record pins the app image.
    await run("docker", ["image", "rm", engineImage], {});
    log(`built ${reference} (${id})`);
    return { reference, id };
  };

  // One image per member when the group has several, so each runs in its own process (STA-3273); one otherwise.
  // Each is recorded and named by member key; the engine's build selects the member's engine service (R4-H1).
  const members = composeMembersOf(facts);
  const perMember = members.length > 1;
  const services: Record<string, { readonly reference: string; readonly id: string }> = {};
  if (perMember)
    for (const member of members)
      services[member.member] = await buildImage(member, member.member, `-${member.member}`);
  const first = perMember
    ? services[members[0]?.member ?? ""]
    : await buildImage(undefined, members[0]?.member, "");
  if (first === undefined) throw new RunwayUnresolvedError("the build made no image");
  const image: ComposeImage = {
    reference: first.reference,
    id: first.id,
    engine: facts.engine,
    target,
    builtAt: (options.now ?? (() => new Date()))().toISOString(),
    ...(perMember ? { services } : {}),
  };
  writeFileSync(join(deployDir, COMPOSE_DEPLOY.imageFile), `${JSON.stringify(image, null, 2)}\n`);
  rmSync(join(deployDir, COMPOSE_DEPLOY.pinFile), { force: true });
  return image;
}
