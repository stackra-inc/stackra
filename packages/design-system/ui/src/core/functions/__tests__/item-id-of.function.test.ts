/**
 * Stackra file contract:
 * Purpose: unit and type tests of `itemIdOf` and `ItemIdentity` (STA-3297): an item's `id` and its deprecated `key`
 *          give the same id; the old name warns once per component in development, as does an item with both names
 *          or neither, and nothing warns without the development flag; and, as types, an app's interface still
 *          extends the six item types (review M2: no TS2312), `itemIdOf` reads a `string`, and `key` stays readable.
 * Boundary: pure functions; `console.warn` is a spy; the type assertions run under `tsc --noEmit`.
 * Runtime: node
 * Governing contract: STA-3297 (item identity is `id`); ADR 0022 (test placement).
 */
import type { BarListItem } from "#contracts/types/bar-list-item.type";
import type { BulletItem } from "#contracts/types/bullet-item.type";
import type { SourceItem } from "#contracts/types/source-item.type";
import type { SunburstItem } from "#contracts/types/sunburst-item.type";
import type { TreeDiagramItem } from "#contracts/types/tree-diagram-item.type";
import type { TreemapItem } from "#contracts/types/treemap-item.type";
import { itemIdOf } from "#core/functions/item-id-of.function";

/** An app's own row type: extending an item type must keep compiling (an interface cannot extend a union). */
interface AppRow extends BarListItem {
  readonly region: string;
}
interface AppSource extends SourceItem {
  readonly pinned: boolean;
}
interface AppTile extends TreemapItem, Pick<SunburstItem, "children"> {
  readonly owner: string;
}
interface AppNode extends TreeDiagramItem {
  readonly depth: number;
}
interface AppBullet extends BulletItem {
  readonly unit: string;
}

describe("itemIdOf", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

  afterEach(() => warn.mockClear());

  it("reads the deprecated key exactly as id", () => {
    expect(itemIdOf({ key: "riyadh" })).toBe(itemIdOf({ id: "riyadh" }));
  });

  it("warns once per component for key in development, and not for id", () => {
    itemIdOf({ id: "a" }, "BarList", true);
    for (let render = 0; render < 2; render += 1) itemIdOf({ key: "b" }, "BarList", true);
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      "BarList item's `key` is deprecated; use `id`",
    );
  });

  it("asks for exactly one name: both or neither warn once, and id wins", () => {
    expect(itemIdOf({ id: "a", key: "b" }, "Pair", true)).toBe("a");
    expect(itemIdOf({}, "Empty", true)).toBe("");
    itemIdOf({}, "Empty", true);
    expect(warn.mock.calls.map(([message]) => String(message))).toEqual([
      "@stackra/ui: Pair item gives both `id` and `key`; `id` is used.",
      "@stackra/ui: Empty item gives neither `id` nor `key`.",
    ]);
  });

  it("stays quiet without the development flag", () => {
    itemIdOf({ key: "c" }, "Quiet");
    itemIdOf({}, "Quiet");
    expect(warn).not.toHaveBeenCalled();
  });

  it("keeps the item types extendable and readable as types", () => {
    const row: AppRow = { id: "riyadh", label: "Riyadh", value: 3, region: "central" };
    const source: AppSource = { key: "old", pinned: true };
    expectTypeOf(itemIdOf(row)).toEqualTypeOf<string>();
    expectTypeOf(itemIdOf(source)).toEqualTypeOf<string>();
    expectTypeOf<AppRow["key"]>().toEqualTypeOf<string | undefined>();
    expectTypeOf<AppTile>().toExtend<TreemapItem>();
    expectTypeOf<AppNode>().toExtend<TreeDiagramItem>();
    expectTypeOf<AppBullet>().toExtend<BulletItem>();
    expect(itemIdOf(row)).toBe("riyadh");
    expect(itemIdOf(source)).toBe("old");
  });
});
