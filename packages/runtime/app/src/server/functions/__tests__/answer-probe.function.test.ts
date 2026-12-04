/**
 * Stackra file contract:
 * Purpose: unit tests of `answerProbe`: `/healthz` is 200 `up` until a drain, then 503 `draining`; `/readyz` is 200
 *          `{"status":"ready"}` when no indicator is down and 503 `{"status":"not_ready"}` otherwise or once draining
 *          (no readiness round runs then); the body never names a dependency; any other route or method is not
 *          answered.
 * Boundary: test only; the readiness round is a fake (`readinessOf` has its own tests).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; registry gap R-27; STA-3274 (review MEDIUM-1: a bare public body).
 */
import { describe, expect, it } from "@stackra/testing";

import { answerProbe } from "#server/functions/answer-probe.function";

/** A readiness round that answers `down`, counting its calls. */
function readinessDown(down: readonly string[]): {
  readonly readiness: () => Promise<{ readonly down: readonly string[] }>;
  readonly calls: () => number;
} {
  let calls = 0;
  return {
    readiness: async () => {
      calls += 1;
      return { down };
    },
    calls: () => calls,
  };
}

describe("answerProbe", () => {
  it("answers /healthz 200 while alive and 503 once draining", async () => {
    const { readiness } = readinessDown([]);
    expect(await answerProbe("GET", "/healthz", { alive: () => true, readiness })).toEqual({
      status: 200,
      body: { status: "up" },
    });
    expect(await answerProbe("GET", "/healthz", { alive: () => false, readiness })).toEqual({
      status: 503,
      body: { status: "draining" },
    });
  });

  it("answers /readyz 200 with a bare ready status when nothing is down", async () => {
    const { readiness } = readinessDown([]);
    expect(await answerProbe("GET", "/readyz", { alive: () => true, readiness })).toEqual({
      status: 200,
      body: { status: "ready" },
    });
  });

  it("answers /readyz 503 not_ready when an indicator is down, naming none of them", async () => {
    const { readiness } = readinessDown(["database", "stripe"]);
    const answer = await answerProbe("GET", "/readyz", { alive: () => true, readiness });
    expect(answer).toEqual({ status: 503, body: { status: "not_ready" } });
    expect(JSON.stringify(answer)).not.toMatch(/database|stripe/);
  });

  it("answers /readyz 503 once draining, without running a readiness round", async () => {
    const round = readinessDown([]);
    expect(
      await answerProbe("GET", "/readyz", { alive: () => false, readiness: round.readiness }),
    ).toEqual({ status: 503, body: { status: "not_ready" } });
    expect(round.calls()).toBe(0);
  });

  it("does not answer another route or method", async () => {
    const state = { alive: () => true, readiness: readinessDown([]).readiness };
    expect(await answerProbe("GET", "/orders", state)).toBeUndefined();
    expect(await answerProbe("POST", "/healthz", state)).toBeUndefined();
  });
});
