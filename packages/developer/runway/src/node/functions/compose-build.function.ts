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
 *               on the loopback interface (`registry:2.8.3`, pinned), which the host pulls from and then removes
 *               (re-review R-M2: no container holds the socket);
 *             both with the engine's telemetry off (`DISABLE_ENCORE_TELEMETRY=1`, review M1);
 *          3. reads that image's variables, working folder and entrypoint, writes the app Dockerfile
 *             (`imageDockerfileOf`: multi-stage, non-root, health check on `/healthz`) and builds the app image;
 *          4. removes the engine image (the app image holds all it needs) and records the app image's tag and id in
 *             `image.json`, which the render pins.
 *          A group of several service members gets steps 2 (the engine's build) to 4 once per member, the engine
 *          hosting that member alone (`--services <member> --gateways api-gateway`), so each member runs in its own
 *          process with its own database connection, scheduler and queue worker; `image.json` records each member's
 *          image under `services` (STA-3273). One install serves every member.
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
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { COMPOSE_IMAGES } from "#core/constants/compose-images.constant";
import { ENGINE_RELEASES } from "#core/constants/engine-releases.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { builderDockerfileOf } from "#core/functions/builder-dockerfile-of.function";
import { imageDockerfileOf } from "#core/functions/image-dockerfile-of.function";
import { runtimeConfigOf } from "#core/functions/runtime-config-of.function";
import { prepareComposeFolder } from "#node/functions/prepare-compose-folder.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { ComposeContext } from "#node/types/compose-context.type";
import type { ComposeImage } from "#node/types/compose-image.type";

/** The registry's port inside its own container, which the engine-build container shares. */
const REGISTRY_PORT = 5000;

/** What the build folder's own install adds; left out of the content hash. */
const INSTALL_ENTRIES = new Set(["node_modules"]);

/** The engine's documented switch that turns its CLI telemetry off; needs no daemon, unlike `telemetry disable`. */
const NO_TELEMETRY = "DISABLE_ENCORE_TELEMETRY=1";

/** `--user <uid>:<gid>` of the invoking user, where the platform has one (not on Windows). */
function userFlag(): string[] {
  const uid = process.getuid?.();
  const gid = process.getgid?.();
  return uid === undefined || gid === undefined ? [] : ["--user", `${uid}:${gid}`];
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
 * @param options - the runner `docker` goes through, a line logger and, for tests, the clock.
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
      ...userFlag(),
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
   * The engine image of `members` (every member when undefined), then the app image over it; the engine image is
   * removed once the app image exists.
   */
  const buildImage = async (
    members: readonly string[] | undefined,
    suffix: string,
  ): Promise<{ readonly reference: string; readonly id: string }> => {
    const engineImage = `stackra-${project}-${context.environment}${suffix}-engine:${tag}`;
    const reference = `stackra-${project}-${context.environment}${suffix}:${tag}`;
    // The engine's image build pushes to a throwaway registry on the loopback interface; the host pulls from it. No
    // container holds the Docker socket, so nothing the engine runs can reach the host's Docker (re-review R-M2).
    log(
      `building the engine image ${engineImage}${members === undefined ? "" : ` hosting ${members.join(", ")}`} from a copy of the build folder (no Docker socket)`,
    );
    const registry = `stackra-${project}-${context.environment}-registry`;
    await run("docker", ["rm", "-f", "-v", registry], {}).catch(() => "");
    await run(
      "docker",
      [
        "run",
        "-d",
        "--name",
        registry,
        "-p",
        `127.0.0.1::${REGISTRY_PORT}`,
        COMPOSE_IMAGES.registry,
      ],
      {},
    );
    const pushed = `localhost:${REGISTRY_PORT}/${engineImage}`;
    // One process per member: the engine bundles only the named service and serves it through its own gateway.
    const selection =
      members === undefined
        ? ""
        : ` --services ${members.join(",")} --gateways ${COMPOSE_DEPLOY.gateway}`;
    let pulled = "";
    try {
      const published =
        (await run("docker", ["port", registry, `${REGISTRY_PORT}/tcp`], {}))
          .trim()
          .split("\n")[0] ?? "";
      await run(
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
          ].join(" && "),
        ],
        {},
      );
      // The host's Docker trusts a loopback registry over plain HTTP; the pulled image is tagged with the local name.
      pulled = `${published}/${engineImage}`;
      await run("docker", ["pull", "-q", pulled], {});
      await run("docker", ["tag", pulled, engineImage], {});
    } finally {
      if (pulled !== "") await run("docker", ["image", "rm", pulled], {}).catch(() => "");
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
      members === undefined || facts.probes === undefined || members.includes(facts.probes);
    writeFileSync(
      join(dockerfiles, "image.Dockerfile"),
      imageDockerfileOf({
        engineImage,
        nodeImage: COMPOSE_IMAGES.node,
        env,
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
  const perMember = facts.services.length > 1;
  const services: Record<string, { readonly reference: string; readonly id: string }> = {};
  if (perMember)
    for (const member of facts.services)
      services[member] = await buildImage([member], `-${member}`);
  const first = perMember ? services[facts.services[0] ?? ""] : await buildImage(undefined, "");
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
