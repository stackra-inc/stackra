/**
 * Stackra file contract:
 * Purpose: unit tests of `composeSmoke` (STA-3273), with a fake `docker`: it runs the image with no network, read-only,
 *          with every capability dropped; without variables the image must exit non-zero, then with placeholders
 *          (never a real value) `/healthz` must answer 200; both containers are removed whatever happens; an image that
 *          starts without its variables, or never answers, fails the smoke; and there is no smoke without a build.
 * Boundary: test only; no Docker is reached; time is faked.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10; questionnaire X4 check 10.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";
import {
  composeRepository,
  fakeDocker,
  CHANNELS_IMAGE_ID,
  IMAGE_ID,
  TEST_VALUES,
} from "#node/functions/__tests__/fixtures/compose-repository.fixture";
import { composeSmoke } from "#node/functions/compose-smoke.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";

/** A fake clock that moves one second per read, and a sleep that does nothing. */
function fakeTime(): { now: () => number; sleep: () => Promise<void> } {
  let tick = 0;
  return { now: () => (tick += 1000), sleep: async () => undefined };
}

describe("composeSmoke", () => {
  it("passes when the image refuses to start bare and answers /healthz with placeholders, offline", async () => {
    const docker = fakeDocker([
      [/^inspect .* stackra-compose-proof-production-smoke-closed$/, "exited 1"],
      [
        /^-c docker logs .*-closed 2>&1$/,
        "Error: failed to resolve password: environment variable not found",
      ],
      [/^exec stackra-compose-proof-production-smoke node -e/, '200 {"status":"ok"}\n'],
    ]);
    const lines: string[] = [];
    const result = await composeSmoke(
      readComposeContext(composeRepository({ image: true }), "production"),
      {
        run: docker.run,
        log: (line) => lines.push(line),
        ...fakeTime(),
      },
    );
    expect(result).toMatchObject({
      image: IMAGE_ID,
      withoutVariables: "refused",
      healthz: '200 {"status":"ok"}',
    });
    // two members, one image each: each smoked twice, as its own member (STA-3273)
    const runs = docker.calls.filter((call) => call[1] === "run");
    expect(runs).toHaveLength(4);
    for (const call of runs)
      expect(call.join(" ")).toContain(
        "--network none --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true",
      );
    expect(runs[0]?.join(" ")).toContain(
      "-e STACKRA_HOSTED_SERVICES=catalogue -e STACKRA_HOSTING=compose",
    );
    expect(runs[0]?.join(" ")).not.toContain("STACKRA_AUTH_SIGNING_KEY");
    expect(runs[1]?.join(" ")).toContain(
      "-e STACKRA_AUTH_SIGNING_KEY=smoke-placeholder-not-a-secret",
    );
    expect(runs[3]?.join(" ")).toContain("-e STACKRA_HOSTED_SERVICES=channels");
    expect(runs[3]?.at(-1)).toBe(CHANNELS_IMAGE_ID);
    for (const value of Object.values(TEST_VALUES)) expect(runs[1]?.join(" ")).not.toContain(value);
    expect(docker.calls.filter((call) => call[1] === "rm").length).toBeGreaterThanOrEqual(8);
    // the probe routes' owner answers /healthz, the other member the engine's own health route
    expect(result.services).toMatchObject({
      catalogue: { path: "/healthz" },
      channels: { path: "/__encore/healthz" },
    });
    expect(lines.join("\n")).toContain("refused to start");
  });

  it("fails when the image starts without its variables", async () => {
    const docker = fakeDocker([[/^inspect /, "running 0"]]);
    await expect(
      composeSmoke(readComposeContext(composeRepository({ image: true }), "production"), {
        run: docker.run,
        log: () => undefined,
        timeoutSeconds: 3,
        ...fakeTime(),
      }),
    ).rejects.toBeInstanceOf(RunwayComposeFailedError);
    expect(docker.calls.at(-1)).toEqual([
      "docker",
      "rm",
      "-f",
      "stackra-compose-proof-production-smoke-closed",
    ]);
  });

  it("fails when the image stops without its variables for another reason", async () => {
    const docker = fakeDocker([
      [/^inspect /, "exited 1"],
      [/^-c docker logs /, "Error [ERR_MODULE_NOT_FOUND]: Cannot find package '~encore'"],
    ]);
    await expect(
      composeSmoke(readComposeContext(composeRepository({ image: true }), "production"), {
        run: docker.run,
        log: () => undefined,
        ...fakeTime(),
      }),
    ).rejects.toThrow(/not because they were missing/);
  });

  it("fails when /healthz never answers, and needs a build first", async () => {
    const docker = fakeDocker([
      [/^inspect /, "exited 1"],
      [
        /^-c docker logs .*-closed 2>&1$/,
        "Error: failed to resolve password: environment variable not found",
      ],
      [/^exec /, new Error("not running")],
      [/^logs /, "boom"],
    ]);
    await expect(
      composeSmoke(readComposeContext(composeRepository({ image: true }), "production"), {
        run: docker.run,
        log: () => undefined,
        timeoutSeconds: 3,
        ...fakeTime(),
      }),
    ).rejects.toThrow(/did not answer \/healthz with no network[\s\S]*boom/);
    await expect(
      composeSmoke(readComposeContext(composeRepository(), "production"), {
        run: docker.run,
        log: () => undefined,
      }),
    ).rejects.toThrow(/no app image yet/);
  });
});
