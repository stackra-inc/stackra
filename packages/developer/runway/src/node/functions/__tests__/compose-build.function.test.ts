/**
 * Stackra file contract:
 * Purpose: unit tests of `composeBuild` (STA-3273), with a fake `docker`: it writes the runtime config (names only) and
 *          both Dockerfiles, builds the builder, runs it over the build folder with the runtime config read-only and
 *          the Docker socket, installs production packages only and runs the engine's image build for the host's
 *          architecture, builds the app image from the engine image's own settings, removes the engine image and
 *          records the app image; the same export gives the same tag; and an architecture with no pinned engine
 *          release is refused before anything runs.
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
    [/^image inspect --format \{\{json \.Config\}\}/, ENGINE_CONFIG],
    [/^image inspect --format \{\{\.Id\}\}/, `${IMAGE_ID}\n`],
  ]);

describe("composeBuild", () => {
  it("builds the builder, the engine image and the app image, then records the app image", async () => {
    const root = composeRepository();
    const docker = arm64();
    const image = await composeBuild(readComposeContext(root, "production"), {
      run: docker.run,
      log: () => undefined,
      now: () => new Date("2026-12-05T04:00:00.000Z"),
    });
    expect(image).toMatchObject({ id: IMAGE_ID, engine: "1.58.10", target: "linux_arm64" });
    expect(image.reference).toMatch(/^stackra-compose-proof:[\da-f]{12}$/);
    const steps = docker.calls.map((call) => call.slice(1, 3).join(" "));
    expect(steps).toEqual([
      "info --format",
      "build -q",
      "run --rm",
      "image inspect",
      "build -q",
      "image inspect",
      "image rm",
    ]);
    const builder = docker.calls[2]?.join(" ") ?? "";
    expect(builder).toContain(`${join(root, ".stackra/build/app")}:/app`);
    expect(builder).toContain("runtime.config.json:/config/runtime.config.json:ro");
    expect(builder).toContain("/var/run/docker.sock:/var/run/docker.sock");
    expect(builder).toContain("npm install --omit=dev");
    expect(builder).toContain(
      "encore build docker --arch arm64 --base node:22-bookworm-slim@sha256:",
    );
    const deploy = join(root, ".stackra/deploy/compose");
    expect(JSON.parse(readFileSync(join(deploy, "image.json"), "utf8"))).toEqual(image);
    const dockerfile = readFileSync(join(deploy, "build/image.Dockerfile"), "utf8");
    expect(dockerfile).toContain("USER node");
    expect(dockerfile).not.toMatch(/\bPATH=/);
    expect(readFileSync(join(deploy, "build/builder.Dockerfile"), "utf8")).toContain(
      "linux_arm64.tar.gz",
    );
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
