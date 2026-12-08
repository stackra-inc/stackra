/**
 * Stackra file contract:
 * Purpose: unit tests of `runDocker` with `sh` standing in for the docker CLI: the exit code, binary-safe standard
 *          output, standard error, streamed chunks, standard input, the time limit that kills the call, and a CLI that
 *          cannot start (127).
 * Boundary: test only; runs `sh`, never docker.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decision 3).
 */
import { describe, expect, it } from "@stackra/testing";

import { runDocker } from "#node/functions/run-docker.function";

describe(runDocker, () => {
  it("returns the exit code and both streams, streaming them as they come", async () => {
    const chunks: string[] = [];
    const result = await runDocker("sh", ["-c", "printf out; printf err >&2; exit 3"], {
      onOutput: (chunk) => chunks.push(chunk.stream),
    });
    expect(result).toMatchObject({ code: 3, stderr: "err", timedOut: false });
    expect(result.stdout.toString()).toBe("out");
    expect(chunks.sort()).toEqual(["stderr", "stdout"]);
  });

  it("writes standard input", async () => {
    const result = await runDocker("sh", ["-c", "cat"], { stdin: new Uint8Array([0, 1, 255]) });
    expect([...result.stdout]).toEqual([0, 1, 255]);
  });

  it("kills a call past its time limit", async () => {
    const result = await runDocker("sh", ["-c", "sleep 5"], { timeoutMs: 200 });
    expect(result.timedOut).toBe(true);
  });

  it("answers 127 when the CLI cannot start", async () => {
    const result = await runDocker("/no/such/docker", [], {});
    expect(result.code).toBe(127);
  });
});
