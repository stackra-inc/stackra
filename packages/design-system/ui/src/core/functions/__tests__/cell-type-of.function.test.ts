/**
 * Stackra file contract:
 * Purpose: proves `cellTypeOf` gives each column's value kind for a cell's `data-type`, and `text` for a column that
 *          sets none or an unknown kind.
 * Boundary: pure unit test.
 * Runtime: node
 * Governing contract: ADR 0505; ADR 0022 (test placement); STA-3193.
 */
// @covers sta-3192:FR-004 sta-3192:P-002
import { RuleFieldType } from "#contracts/enums/rule-field-type.enum";
import { cellTypeOf } from "#core/functions/cell-type-of.function";

describe("cellTypeOf", () => {
  it.each(RuleFieldType)("gives %s for a column of that type", (type) => {
    expect(cellTypeOf({ id: "a", label: "A", type })).toBe(type);
  });

  it("gives text for a column that sets no type, a plain table column included", () => {
    expect(cellTypeOf({ id: "a", label: "A" })).toBe("text");
    expect(cellTypeOf({ id: "a", label: "A", type: undefined })).toBe("text");
  });

  it("gives text for a kind the data family does not know", () => {
    expect(cellTypeOf({ id: "a", label: "A", type: "id" })).toBe("text");
    expect(cellTypeOf({ id: "a", label: "A", type: 7 })).toBe("text");
  });
});
