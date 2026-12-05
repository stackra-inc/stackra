/**
 * Stackra file contract:
 * Purpose: unit tests of `searchUiCatalogue` and `findUiComponent` (STA-3297): a name ranks first, a purpose finds the
 *          component by its words, a prefix counts, the platform and category filters and the limit apply, ties keep
 *          the catalogue order, and a name, part, slug or key opens one row.
 * Boundary: pure functions over in-memory rows.
 * Runtime: node (vitest)
 * Governing contract: STA-3297 (ask 4: offline `ui_search` and `ui_describe`).
 */
import { describe, expect, it } from "@stackra/testing";

import { findUiComponent } from "#core/functions/find-ui-component.function";
import { searchUiCatalogue } from "#core/functions/search-ui-catalogue.function";
import type { UiCatalogueRow } from "#core/types/ui-catalogue-row.type";

/** A row with the fields the search reads. */
const row = (name: string, extra: Partial<UiCatalogueRow> = {}): UiCatalogueRow => {
  const slug = name.replaceAll(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
  return {
    key: `free/${slug}`,
    slug,
    name,
    title: name,
    description: "",
    category: "actions",
    platforms: ["react", "native"],
    parts: [name],
    keywords: [],
    imports: {},
    file: `components/${slug}.json`,
    ...extra,
  };
};

const ROWS: readonly UiCatalogueRow[] = [
  row("Button", {
    description: "Starts an action; shows a spinner while busy.",
    keywords: ["press", "busy"],
  }),
  row("ApprovalCard", {
    category: "ai",
    platforms: ["react"],
    description: "A tool call that waits for a person: Approve or Deny.",
    keywords: ["approve", "deny", "tool call"],
  }),
  row("Dropdown", { parts: ["Dropdown", "Dropdown.Trigger", "Dropdown.Item"] }),
  row("BarChart", { category: "charts", keywords: ["chart", "bars"] }),
  row("LineChart", { category: "charts", keywords: ["chart", "lines"] }),
];

describe("searchUiCatalogue", () => {
  it("ranks an exact name first", () => {
    expect(searchUiCatalogue(ROWS, "button")[0]?.name).toBe("Button");
    expect(searchUiCatalogue(ROWS, "ApprovalCard")[0]?.score).toBeGreaterThanOrEqual(100);
  });

  it("finds a component by what it does", () => {
    expect(searchUiCatalogue(ROWS, "approve a tool call")[0]?.name).toBe("ApprovalCard");
    expect(searchUiCatalogue(ROWS, "busy")[0]?.name).toBe("Button");
  });

  it("counts a prefix and a part", () => {
    expect(searchUiCatalogue(ROWS, "approv").map((hit) => hit.name)).toEqual(["ApprovalCard"]);
    expect(searchUiCatalogue(ROWS, "item")[0]?.name).toBe("Dropdown");
  });

  it("filters by platform and category, limits, and keeps ties in catalogue order", () => {
    expect(searchUiCatalogue(ROWS, "approve", { platform: "native" })).toEqual([]);
    expect(searchUiCatalogue(ROWS, "chart", { category: "charts" }).map((hit) => hit.name)).toEqual(
      ["BarChart", "LineChart"],
    );
    expect(searchUiCatalogue(ROWS, "chart", { limit: 1 })).toHaveLength(1);
  });

  it("returns nothing for words no component holds, and short words do not count (review L2)", () => {
    expect(searchUiCatalogue(ROWS, "zebra")).toEqual([]);
    expect(searchUiCatalogue(ROWS, "a an to")).toEqual([]);
  });
});

describe("findUiComponent", () => {
  it.each([
    ["Button", "button"],
    ["button", "button"],
    ["free/approval-card", "approval-card"],
    ["approvalcard", "approval-card"],
    ["Dropdown.Item", "dropdown"],
    ["dropdown.trigger", "dropdown"],
  ])("opens %j as %j", (name, slug) => {
    expect(findUiComponent(ROWS, name)?.slug).toBe(slug);
  });

  it("finds nothing for an unknown name", () => {
    expect(findUiComponent(ROWS, "Nope")).toBeUndefined();
  });
});
