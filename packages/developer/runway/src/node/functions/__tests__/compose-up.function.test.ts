/**
 * Stackra file contract:
 * Purpose: unit tests of `composeUp` and `composeDown` (STA-3273), with a fake `docker`: `up` refuses before anything
 *          runs when the secrets file is missing, otherwise renders, smokes the image with no network first and then
 *          runs `docker compose up --detach --wait` with the secrets file, returning each service's state; a failed
 *          `up` carries the services' last log lines; `down` removes the project, its volumes only when asked, and the
 *          app and builder images only when asked.
 * Boundary: test only; no Docker is reached; temporary repositories; test values only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10.
 */
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";
import {
  composeRepository,
  fakeDocker,
  TEST_VALUES,
} from "#node/functions/__tests__/fixtures/compose-repository.fixture";
import { composeDown } from "#node/functions/compose-down.function";
import { composeUp } from "#node/functions/compose-up.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { writeComposeSecrets } from "#node/functions/write-compose-secrets.function";

/** A repository with a built image and a written secrets file. */
function ready(): string {
  const root = composeRepository({ image: true });
  writeComposeSecrets(readComposeContext(root, "production"), TEST_VALUES);
  return root;
}

/** A Docker whose smoke passes and whose Compose answers `compose`. */
const healthy = (compose: string | Error = "") =>
  fakeDocker([
    [/^inspect /, "exited 1"],
    [/^exec /, '200 {"status":"ok"}'],
    [/^compose .* up /, compose],
    [/^compose .* ps /, "app Up 5 seconds (healthy)\nmigrate Exited (0) 6 seconds ago\n"],
    [/^compose .* logs /, "migrate-1 | [migrate] refused: boom"],
  ]);

describe("composeUp", () => {
  it("refuses before anything runs when there is no secrets file", async () => {
    const docker = healthy();
    await expect(
      composeUp(readComposeContext(composeRepository({ image: true }), "production"), {
        run: docker.run,
        log: () => undefined,
      }),
    ).rejects.toThrow(/no secrets\.env yet/);
    expect(docker.calls).toEqual([]);
  });

  it("smokes the image with no network first, then starts the project and waits for it", async () => {
    const root = ready();
    const docker = healthy();
    const status = await composeUp(readComposeContext(root, "production"), {
      run: docker.run,
      log: () => undefined,
    });
    expect(status).toContain("app Up 5 seconds (healthy)");
    const first = docker.calls.findIndex((call) => call.includes("--network"));
    const up = docker.calls.findIndex((call) => call.includes("up"));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(up).toBeGreaterThan(first);
    const deploy = join(root, ".stackra/deploy/compose");
    expect(docker.calls[up]).toEqual([
      "docker",
      "compose",
      "-f",
      join(deploy, "compose.yaml"),
      "--env-file",
      join(deploy, "secrets.env"),
      "up",
      "--detach",
      "--wait",
      "--wait-timeout",
      "180",
    ]);
  });

  it("carries the last log lines when a service fails", async () => {
    const docker = healthy(new Error("service migrate exited 1"));
    await expect(
      composeUp(readComposeContext(ready(), "production"), {
        run: docker.run,
        log: () => undefined,
      }),
    ).rejects.toSatisfy(
      (error: unknown) =>
        error instanceof RunwayComposeFailedError &&
        /\[migrate\] refused: boom/.test(error.message),
    );
  });
});

describe("composeDown", () => {
  it("removes the project, and the volumes and images only when asked", async () => {
    const root = ready();
    const docker = healthy();
    await composeUp(readComposeContext(root, "production"), {
      run: docker.run,
      log: () => undefined,
    });
    const plain = fakeDocker();
    await composeDown(readComposeContext(root, "production"), {
      run: plain.run,
      log: () => undefined,
    });
    expect(plain.calls).toHaveLength(1);
    expect(plain.calls[0]).toContain("down");
    expect(plain.calls[0]).not.toContain("--volumes");
    const all = fakeDocker();
    await composeDown(readComposeContext(root, "production"), {
      run: all.run,
      log: () => undefined,
      volumes: true,
      images: true,
    });
    expect(all.calls.map((call) => call.slice(1).join(" "))).toEqual([
      expect.stringMatching(/ down --remove-orphans --volumes$/),
      "image rm stackra-compose-proof:0123456789ab",
      "image rm stackra-compose-proof-builder:1.58.10-linux_arm64",
    ]);
  });
});
