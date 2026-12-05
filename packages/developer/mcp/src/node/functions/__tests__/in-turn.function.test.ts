/**
 * Stackra file contract:
 * Purpose: unit tests of `inTurn`: calls for one key run one after another in the order they came, a failing call
 *          releases the turn, and calls for different keys run side by side.
 * Boundary: test only; timers through real promises.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 7 (review L2).
 */
import { describe, expect, it } from "@stackra/testing";

import { inTurn } from "#node/functions/in-turn.function";

/** A call that logs its start and end around a short wait. */
const step =
  (log: string[], name: string, fail = false) =>
  async () => {
    log.push(`${name}:start`);
    await new Promise((resolve) => {
      setTimeout(resolve, 5);
    });
    log.push(`${name}:end`);
    if (fail) throw new Error(name);
    return name;
  };

describe("inTurn", () => {
  it("runs one key's calls one at a time, in order, past a failure", async () => {
    const log: string[] = [];
    const results = await Promise.allSettled([
      inTurn("k", step(log, "a")),
      inTurn("k", step(log, "b", true)),
      inTurn("k", step(log, "c")),
    ]);
    expect(log).toEqual(["a:start", "a:end", "b:start", "b:end", "c:start", "c:end"]);
    expect(results.map((result) => result.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
  });

  it("runs different keys side by side", async () => {
    const log: string[] = [];
    await Promise.all([inTurn("x", step(log, "x")), inTurn("y", step(log, "y"))]);
    expect(log.slice(0, 2)).toEqual(["x:start", "y:start"]);
  });
});
