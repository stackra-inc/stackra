/**
 * Stackra file contract:
 * Purpose: tests of `readTamoPart`, the read adapter for the old `data-tamo-*` parts: a known kind with object data is
 *          read with its kind; an unknown kind, a non-Tamo chunk or data that is not an object reads as `undefined`.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 22).
 */
import { describe, expect, it } from "@stackra/testing";

import { readTamoPart } from "#contracts/functions/read-tamo-part.function";

describe("readTamoPart", () => {
  it("reads an old Tamo part with its kind", () => {
    expect(readTamoPart({ type: "data-tamo-suggestions", data: { items: [] } })).toEqual({
      kind: "suggestions",
      data: { items: [] },
    });
  });

  it("reads nothing else", () => {
    expect(readTamoPart({ type: "data-tamo-nope", data: {} })).toBeUndefined();
    expect(readTamoPart({ type: "data-blocks", data: {} })).toBeUndefined();
    expect(readTamoPart({ type: "data-tamo-table", data: "rows" })).toBeUndefined();
  });
});
