/**
 * Stackra file contract:
 * Purpose: unit tests of `withTransientRetry`: a transient failure that recovers is retried with one logged line per
 *          retry and the backoff waits in order; a failure that is not transient is thrown at once; after the limit
 *          the last failure is thrown unchanged, with the platform's own message.
 * Boundary: test only; the sleep resolves at once and records each wait.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3696.
 */
import { describe, expect, it } from "@stackra/testing";

import { withTransientRetry } from "#node/functions/with-transient-retry.function";

/** A command that fails with each of `failures` in turn, then answers "ok". */
function flaky(failures: string[]) {
  let calls = 0;
  return {
    work: async () => {
      calls += 1;
      const failure = failures.shift();
      if (failure !== undefined) throw new Error(failure);
      return "ok";
    },
    calls: () => calls,
  };
}

/** The options, recording each wait and each line. */
function options(delaysMs: number[] = [5000, 15_000]) {
  const waits: number[] = [];
  const lines: string[] = [];
  return {
    waits,
    lines,
    value: {
      label: "wrangler versions upload",
      delaysMs,
      sleep: async (ms: number) => {
        waits.push(ms);
      },
      log: (line: string) => lines.push(line),
    },
  };
}

describe(withTransientRetry, () => {
  /** Two transient failures, then success: two retries, backoff in order, each logged with its reason. */
  it("retries transient failures with backoff and logs each reason", async () => {
    const command = flaky(["listing containers failed", "503 Service Unavailable"]);
    const { waits, lines, value } = options();

    await expect(withTransientRetry(command.work, value)).resolves.toBe("ok");
    expect(command.calls()).toBe(3);
    expect(waits).toEqual([5000, 15_000]);
    expect(lines).toEqual([
      "runway: retry 1 of 2 of wrangler versions upload in 5s: listing containers failed",
      "runway: retry 2 of 2 of wrangler versions upload in 15s: the platform answered 5xx",
    ]);
  });

  /** A refused token is not transient: no retry, no wait, the original error. */
  it("throws a failure that is not transient at once", async () => {
    const command = flaky(["Authentication error [code: 10000]"]);
    const { waits, lines, value } = options();

    await expect(withTransientRetry(command.work, value)).rejects.toThrow(
      "Authentication error [code: 10000]",
    );
    expect(command.calls()).toBe(1);
    expect(waits).toEqual([]);
    expect(lines).toEqual([]);
  });

  /** Past the limit the last failure surfaces unchanged, so the person reads the platform's message. */
  it("throws the last failure unchanged after the limit", async () => {
    const command = flaky(["listing containers failed", "listing containers failed (again)"]);
    const { value } = options([0]);

    await expect(withTransientRetry(command.work, value)).rejects.toThrow(
      "listing containers failed (again)",
    );
    expect(command.calls()).toBe(2);
  });
});
