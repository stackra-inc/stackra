/**
 * Stackra file contract:
 * Purpose: proves `pageSizeMemoryKeyOf` gives each person, organisation and list a key of its own, and that no scope and
 *          list can run into another pair whatever characters their names hold.
 * Boundary: pure function; no DOM.
 * Runtime: node
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: remembered for each
 *          person in each organisation); ADR 0022 (test placement).
 */
import { pageSizeMemoryKeyOf } from "#core/functions/page-size-memory-key-of.function";

describe("pageSizeMemoryKeyOf", () => {
  it("names the scope and the list", () => {
    expect(pageSizeMemoryKeyOf("usr_1.org_7", "people")).toBe(
      "stackra.collection.page-size/usr_1.org_7/people",
    );
  });

  it("differs for another person, another organisation and another list", () => {
    const keys = new Set([
      pageSizeMemoryKeyOf("ada.acme", "orders"),
      pageSizeMemoryKeyOf("grace.acme", "orders"),
      pageSizeMemoryKeyOf("ada.globex", "orders"),
      pageSizeMemoryKeyOf("ada.acme", "people"),
    ]);
    expect(keys.size).toBe(4);
  });

  it("never lets a scope and a list run into another pair", () => {
    expect(pageSizeMemoryKeyOf("a/b", "c")).not.toBe(pageSizeMemoryKeyOf("a", "b/c"));
  });
});
