/**
 * Stackra file contract:
 * Purpose: unit tests of `composeBuild` (STA-3273), with a fake `docker`: it writes the runtime config (names only) and
 *          both Dockerfiles (the builder with the engine's telemetry off), builds the builder, installs the locked
 *          production packages with a frozen lockfile in a run with no Docker socket, as the invoking user, then runs
 *          the engine's image build on a read-only copy of the build folder, with the socket; builds the app image
 *          from the engine image's own settings, removes the engine image and records the app image; the same export
 *          gives the same tag; and an architecture with no pinned engine release is refused before anything runs.
 *          Round 6: each engine image is pulled by the digest the push left, from a repository name no one can guess,
 *          and refused without a digest or when the pulled image lacks it (R3b-L2); each app image bakes in its member
 *          key; an adopted-name member is built by its engine service and recorded by member key (R4-H1).
 * Boundary: test only; no Docker is reached; temporary repositories.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import {
  composeRepository,
  fakeDocker,
  IMAGE_ID,
} from "#node/functions/__tests__/fixtures/compose-repository.fixture";
import { composeBuild } from "#node/functions/compose-build.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";

/** The engine image's settings, as `docker image inspect` prints them. */
const ENGINE_CONFIG = JSON.stringify({
  Env: [
    "ENCORE_INFRA_CONFIG_PATH=/encore/infra.config.json",
    "ENCORE_RUNTIME_LIB=/encore/runtimes/js/encore-runtime.node",
    "PATH=/usr/local/bin:/usr/bin",
  ],
  WorkingDir: "/workspace",
  Entrypoint: [
    "node",
    "--enable-source-maps",
    "/workspace/.encore/build/combined/combined/main.mjs",
  ],
});

/** The digest the fake engine build pushed. */
const DIGEST = `sha256:${"d".repeat(64)}`;

/** A fake Docker on an arm64 host; `pushed` is what the engine build prints, `carried` the pulled image's digests. */
const arm64 = (
  pushed = `pushed\nSTACKRA_PUSHED_DIGEST ${DIGEST}\n`,
  carried = `["127.0.0.1:55000/x/engine@${DIGEST}"]`,
) =>
  fakeDocker([
    [/^info /, "aarch64\n"],
    [/^port /, "127.0.0.1:55000\n"],
    [/^run --rm --network container:/, pushed],
    [/^image inspect --format \{\{json \.Config\}\}/, ENGINE_CONFIG],
    [/^image inspect --format \{\{json \.RepoDigests\}\}/, carried],
    [/^image inspect --format \{\{\.Id\}\}/, `${IMAGE_ID}\n`],
  ]);

describe("composeBuild", () => {
  it("builds the builder, one install, and an engine and app image per member, then records them", async () => {
    const root = composeRepository();
    const docker = arm64();
    const image = await composeBuild(readComposeContext(root, "production"), {
      run: docker.run,
      log: () => undefined,
      now: () => new Date("2026-12-05T04:00:00.000Z"),
    });
    expect(image).toMatchObject({ id: IMAGE_ID, engine: "1.58.10", target: "linux_arm64" });
    // Two members: one image each, each hosting that member alone (STA-3273); the record names both.
    expect(image.reference).toMatch(/^stackra-compose-proof-production-catalogue:[\da-f]{12}$/);
    const tag = image.reference.split(":")[1] ?? "";
    expect(Object.keys(image.services ?? {})).toEqual(["catalogue", "channels"]);
    expect(image.services?.["channels"]?.reference).toBe(
      `stackra-compose-proof-production-channels:${tag}`,
    );
    const perMember = (member: string) => [
      "rm -f",
      "rm -f",
      "run -d",
      "run --rm",
      "run -d",
      "port stackra-compose-proof-production-registry-read",
      "pull -q",
      "image inspect",
      // pulled by the pushed digest, from a repository name no one can guess (R3b-L2)
      expect.stringMatching(
        new RegExp(
          `^tag 127\\.0\\.0\\.1:55000/[\\da-f-]{36}/stackra-compose-proof-production-${member}-engine@${DIGEST}$`,
        ),
      ),
      "image rm",
      "rm -f",
      "rm -f",
      "image inspect",
      "build -q",
      "image inspect",
      "image rm",
    ];
    const steps = docker.calls.map((call) => call.slice(1, 3).join(" "));
    expect(steps).toEqual([
      "info --format",
      "build -q",
      "run --rm",
      ...perMember("catalogue"),
      ...perMember("channels"),
    ]);
    // The install: the frozen lockfile, as the invoking user, telemetry off, and never the Docker socket.
    const install = docker.calls[2]?.join(" ") ?? "";
    expect(install).toContain(`${join(root, ".stackra/build/app")}:/app`);
    expect(install).toContain(
      "corepack pnpm@12.16.1 install --prod --frozen-lockfile --ignore-scripts --config.node-linker=hoisted --store-dir=/tmp/pnpm-store",
    );
    expect(install).toContain("DISABLE_ENCORE_TELEMETRY=1");
    expect(install).not.toContain("docker.sock");
    if (process.getuid !== undefined) expect(install).toContain(`--user ${process.getuid()}:`);
    // The engine build: no Docker socket in any container; it pushes to the throwaway loopback registry instead.
    expect(docker.calls.some((call) => call.join(" ").includes("docker.sock"))).toBe(false);
    // The push registry publishes no port; the host pulls from a read-only one over its storage (round 7).
    const registry = docker.calls[5]?.join(" ") ?? "";
    expect(registry).toMatch(
      /^docker run -d --name stackra-compose-proof-production-registry registry:2\.8\.3@sha256:/,
    );
    expect(registry).not.toContain("-p ");
    const reader = docker.calls[7]?.join(" ") ?? "";
    expect(reader).toContain(
      "--volumes-from stackra-compose-proof-production-registry:ro -p 127.0.0.1::5000 registry:2.8.3@sha256:",
    );
    const engine = docker.calls[6]?.join(" ") ?? "";
    expect(engine).toContain("--network container:stackra-compose-proof-production-registry");
    expect(engine).toContain(`${join(root, ".stackra/build/app")}:/src:ro`);
    expect(engine).toContain("runtime.config.json:/config/runtime.config.json:ro");
    expect(engine).toContain("DISABLE_ENCORE_TELEMETRY=1");
    expect(engine).toContain(
      "cp -a /src /work && cd /work && encore build docker --push --arch arm64 --base node:22-bookworm-slim@sha256:",
    );
    expect(engine).toContain("--services catalogue --gateways api-gateway");
    expect(engine).toMatch(
      / localhost:5000\/[\da-f-]{36}\/stackra-compose-proof-production-catalogue-engine:[\da-f]{12} && node -e '/,
    );
    // the digest is read in the same container, straight after the push, and the host pulls by it
    expect(engine).toContain("docker-content-digest");
    const pull = docker.calls[9]?.join(" ") ?? "";
    expect(pull).toMatch(
      new RegExp(`^docker pull -q 127\\.0\\.0\\.1:55000/[\\da-f-]{36}/\\S+@${DIGEST}$`),
    );
    expect(docker.calls[22]?.join(" ") ?? "").toContain(
      "--services channels --gateways api-gateway",
    );
    // The registry goes whatever happens, with its volume.
    expect(docker.calls.at(-5)).toEqual([
      "docker",
      "rm",
      "-f",
      "-v",
      "stackra-compose-proof-production-registry",
    ]);
    const deploy = join(root, ".stackra/deploy/compose/production");
    expect(JSON.parse(readFileSync(join(deploy, "image.json"), "utf8"))).toEqual(image);
    const dockerfile = readFileSync(join(deploy, "build/image.Dockerfile"), "utf8");
    expect(dockerfile).toContain("USER node");
    // the image bakes in the member it boots, so a run without Runway's file cannot host every member (R4-M1)
    expect(dockerfile).toContain('STACKRA_HOSTED_SERVICES="channels" STACKRA_HOSTING="compose"');
    expect(dockerfile).not.toMatch(/\bPATH=/);
    const builderFile = readFileSync(join(deploy, "build/builder.Dockerfile"), "utf8");
    expect(builderFile).toContain("linux_arm64.tar.gz");
    expect(builderFile).toContain("DISABLE_ENCORE_TELEMETRY=1");
    expect(readFileSync(join(deploy, "runtime.config.json"), "utf8")).toContain(
      '"$env": "STACKRA_AUTH_SIGNING_KEY"',
    );
  });

  it("gives the same export the same tag", async () => {
    const root = composeRepository();
    const first = await composeBuild(readComposeContext(root, "production"), {
      run: arm64().run,
      log: () => undefined,
    });
    const second = await composeBuild(readComposeContext(root, "production"), {
      run: arm64().run,
      log: () => undefined,
    });
    expect(second.reference).toBe(first.reference);
  });

  it("refuses an engine image with no pushed digest, or one whose pulled image lacks it (R3b-L2)", async () => {
    const root = composeRepository();
    await expect(
      composeBuild(readComposeContext(root, "production"), {
        run: arm64("pushed\n").run,
        log: () => undefined,
      }),
    ).rejects.toThrow(/printed no digest/);
    const swapped = arm64(undefined, `["127.0.0.1:55000/x/engine@sha256:${"e".repeat(64)}"]`);
    await expect(
      composeBuild(readComposeContext(root, "production"), {
        run: swapped.run,
        log: () => undefined,
      }),
    ).rejects.toThrow(/does not carry the digest pushed/);
    // the registry and the pulled reference are removed whatever happens
    expect(
      swapped.calls.some((call) =>
        call.join(" ").includes("rm -f -v stackra-compose-proof-production-registry"),
      ),
    ).toBe(true);
  });

  it("builds an adopted-name member by its engine service and records it by member key (R4-H1)", async () => {
    const root = composeRepository();
    const factsPath = join(root, ".stackra/build/app/stackra-build.json");
    const facts = JSON.parse(readFileSync(factsPath, "utf8"));
    writeFileSync(
      factsPath,
      JSON.stringify({
        ...facts,
        services: ["catalogue", "orders"],
        members: [
          { member: "catalogue", service: "catalogue" },
          { member: "shop", service: "orders" },
        ],
      }),
    );
    const docker = arm64();
    const image = await composeBuild(readComposeContext(root, "production"), {
      run: docker.run,
      log: () => undefined,
    });
    expect(Object.keys(image.services ?? {})).toEqual(["catalogue", "shop"]);
    expect(image.services?.["shop"]?.reference).toMatch(/^stackra-compose-proof-production-shop:/);
    expect(
      docker.calls.some((call) => call.join(" ").includes("--services orders --gateways")),
    ).toBe(true);
    expect(
      readFileSync(join(root, ".stackra/deploy/compose/production/build/image.Dockerfile"), "utf8"),
    ).toContain('STACKRA_HOSTED_SERVICES="shop"');
  });

  it("refuses a host architecture with no pinned engine release before building anything", async () => {
    const docker = fakeDocker([[/^info /, "riscv64\n"]]);
    await expect(
      composeBuild(readComposeContext(composeRepository(), "production"), {
        run: docker.run,
        log: () => undefined,
      }),
    ).rejects.toThrow(/no pinned runtime engine release for 1\.58\.10 on riscv64/);
    expect(docker.calls).toHaveLength(1);
  });
});
