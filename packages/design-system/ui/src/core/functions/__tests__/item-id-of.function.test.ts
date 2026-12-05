/**
 * Stackra file contract:
 * Purpose: unit tests of `itemIdOf` (STA-3297): an item's `id` and its deprecated `key` give the same id, and the old
 *          name warns once per component in development and never in a core layout function's call.
 * Boundary: a pure function; `console.warn` is a spy.
 * Runtime: node
 * Governing contract: STA-3297 (item identity is `id`); ADR 0022 (test placement).
 */
import { itemIdOf } from "#core/functions/item-id-of.function";

describe("itemIdOf", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

  afterEach(() => warn.mockClear());

  it("reads the deprecated key exactly as id", () => {
    expect(itemIdOf({ key: "riyadh" })).toBe(itemIdOf({ id: "riyadh" }));
  });

  it("warns once per component in development, and not for id", () => {
    itemIdOf({ id: "a" }, "BarList", true);
    for (let render = 0; render < 2; render += 1) itemIdOf({ key: "b" }, "BarList", true);
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      "BarList item's `key` is deprecated; use `id`",
    );
  });

  it("stays quiet without the development flag", () => {
    itemIdOf({ key: "c" }, "Quiet");
    expect(warn).not.toHaveBeenCalled();
  });
});
