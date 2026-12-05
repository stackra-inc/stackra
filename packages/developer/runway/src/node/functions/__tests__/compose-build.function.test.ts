/**
 * Stackra file contract:
 * Purpose: unit tests of `composeBuild` (STA-3273), with a fake `docker`: it writes the runtime config (names only) and
 *          both Dockerfiles (the builder with the engine's telemetry off), builds the builder, installs the locked
 *          production packages with a frozen lockfile in a run with no Docker socket, as the invoking user, then runs
 *          the engine's image build on a read-only copy of the build folder, with the socket; builds the app image
 *          from the engine image's own settings, removes the engine image and records the app image; the same export
 *          gives the same tag; and an architecture with no pinned engine release is refused before anything runs.
 * Boundary: test only; no Docker is reached; temporary repositories.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10.
 */
import { readFileSync } from "node:fs";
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

/** A fake Docker on an arm64 host. */
const arm64 = () =>
  fakeDocker([
    [/^info /, "aarch64\n"],
    [/^port /, "127.0.0.1:55000\n"],
    [/^image inspect --format \{\{json \.Config\}\}/, ENGINE_CONFIG],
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
      "run -d",
      "port stackra-compose-proof-production-registry",
      "run --rm",
      "pull -q",
      `tag 127.0.0.1:55000/stackra-compose-proof-production-${member}-engine:${tag}`,
      "image rm",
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
    const registry = docker.calls[4]?.join(" ") ?? "";
    expect(registry).toContain("-p 127.0.0.1::5000 registry:2.8.3@sha256:");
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
      / localhost:5000\/stackra-compose-proof-production-catalogue-engine:[\da-f]{12}$/,
    );
    expect(docker.calls[18]?.join(" ") ?? "").toContain(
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
