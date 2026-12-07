/**
 * Stackra file contract:
 * Purpose: proves `presenceSlotOf` keeps a person's slot stable for the same id, spreads ids over the five slots,
 *          honours an explicit slot and wraps any whole number (zero, negatives, above five) into 1 to 5.
 * Boundary: unit test of a pure function.
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (test placement); ADR 0302 (decision 3); STA-3422.
 */
import { presenceSlotOf } from "#core/functions/presence-slot-of.function";

describe("presenceSlotOf", () => {
  it("returns the same slot for the same id, between 1 and 5", () => {
    const slot = presenceSlotOf("usr_ada");
    expect(presenceSlotOf("usr_ada")).toBe(slot);
    expect(slot).toBeGreaterThanOrEqual(1);
    expect(slot).toBeLessThanOrEqual(5);
  });

  it("spreads different ids over more than two slots", () => {
    const ids = Array.from({ length: 40 }, (_, index) => `peer_${index}`);
    const slots = new Set(ids.map((id) => presenceSlotOf(id)));
    expect(slots.size).toBeGreaterThan(2);
    for (const slot of slots) expect([1, 2, 3, 4, 5]).toContain(slot);
  });

  it("uses an explicit slot and wraps it into 1 to 5", () => {
    expect(presenceSlotOf("x", 1)).toBe(1);
    expect(presenceSlotOf("x", 5)).toBe(5);
    expect(presenceSlotOf("x", 6)).toBe(1);
    expect(presenceSlotOf("x", 0)).toBe(5);
    expect(presenceSlotOf("x", -1)).toBe(4);
    expect(presenceSlotOf("x", 2.7)).toBe(2);
  });

  it("falls back to the id when the slot is not a finite number", () => {
    expect(presenceSlotOf("usr_ada", Number.NaN)).toBe(presenceSlotOf("usr_ada"));
  });

  it("hashes the empty id to a valid slot", () => {
    expect([1, 2, 3, 4, 5]).toContain(presenceSlotOf(""));
  });
});
