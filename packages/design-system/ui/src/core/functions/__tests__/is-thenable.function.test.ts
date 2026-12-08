/**
 * Stackra file contract:
 * Purpose: proves `isThenable`: a promise and any object with a `then` function can be awaited; nothing else can, a
 *          `then` that is not a function included.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3049 (busy state on every confirmation).
 */
import { isThenable } from "#core/functions/is-thenable.function";

describe("isThenable", () => {
  it("accepts a promise and any thenable", () => {
    expect(isThenable(Promise.resolve(1))).toBe(true);
    // oxlint-disable-next-line unicorn/no-thenable -- reason: a hand-made thenable is the case under test
    expect(isThenable({ then: () => undefined })).toBe(true);
  });

  it("refuses everything else", () => {
    expect(isThenable(undefined)).toBe(false);
    expect(isThenable(null)).toBe(false);
    expect(isThenable(false)).toBe(false);
    expect(isThenable("then")).toBe(false);
    // oxlint-disable-next-line unicorn/no-thenable -- reason: a `then` that is not a function is the case under test
    expect(isThenable({ then: 1 })).toBe(false);
  });
});
