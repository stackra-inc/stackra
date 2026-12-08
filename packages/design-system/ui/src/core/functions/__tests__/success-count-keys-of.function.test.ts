/**
 * Stackra file contract:
 * Purpose: proves `successCountKeysOf` lists the given counts in the fixed order created, updated, skipped, failed,
 *          keeps a zero only for created, and lists nothing without counts.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); STA-3747.
 */
import { successCountKeysOf } from "#core/functions/success-count-keys-of.function";

describe("successCountKeysOf", () => {
  it("lists the given counts in the fixed order", () => {
    expect(successCountKeysOf({ failed: 1, skipped: 2, updated: 3, created: 4 })).toEqual([
      "created",
      "updated",
      "skipped",
      "failed",
    ]);
  });

  it("keeps a zero only for created", () => {
    expect(successCountKeysOf({ created: 0, updated: 0, skipped: 0, failed: 0 })).toEqual([
      "created",
    ]);
    expect(successCountKeysOf({ updated: 4, skipped: 0 })).toEqual(["updated"]);
  });

  it("lists nothing without counts", () => {
    expect(successCountKeysOf(undefined)).toEqual([]);
    expect(successCountKeysOf({})).toEqual([]);
  });
});
