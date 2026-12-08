/**
 * Stackra file contract:
 * Purpose: proves `rowOrderOf` lists the ids in the rows' order, and gathers them under their groups in the order the
 *          groups first appear when the rows are grouped, as the table draws them.
 * Boundary: pure function; no DOM.
 * Runtime: node
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the published row order
 *          matches what is shown); ADR 0022 (test placement).
 */
import { rowOrderOf } from "#core/functions/row-order-of.function";

const ROWS = [
  { id: "o1", city: "Doha" },
  { id: "o2", city: "Dubai" },
  { id: "o3", city: "Doha" },
  { id: "o4", city: "Riyadh" },
  { id: "o5", city: "Dubai" },
];

describe("rowOrderOf", () => {
  it("lists the ids in the rows' order", () => {
    expect(rowOrderOf(ROWS, null)).toEqual(["o1", "o2", "o3", "o4", "o5"]);
  });

  it("gathers the ids under their groups, in the order the groups first appear", () => {
    expect(rowOrderOf(ROWS, "city")).toEqual(["o1", "o3", "o2", "o5", "o4"]);
  });
});
