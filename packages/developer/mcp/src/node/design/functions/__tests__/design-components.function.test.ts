/**
 * Stackra file contract:
 * Purpose: unit tests of `designComponents`: with no input, names grouped by category with no descriptions and the
 *          unregistered parts named; a category by id or title, and a platform, filter with one-line descriptions; a
 *          category filter leaves unregistered parts out, a platform filter keeps those on it; an unknown category
 *          fails with the list.
 * Boundary: test only; in-memory sources over the shared fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { describe, expect, it } from "@stackra/testing";

import { designComponents } from "#node/design/functions/design-components.function";

import { DESIGN_FIXTURES } from "./design-sources.fixture";

/** The shared fixtures this file uses. */
const { fakeSources } = DESIGN_FIXTURES;

describe("designComponents", () => {
  it("lists names by category without descriptions when given no input", () => {
    const doc = designComponents({}, fakeSources());

    expect(doc).toMatchObject({ ok: true, total: 6 });
    expect(doc["categories"]).toEqual([
      { id: "actions", title: "Actions", count: 2, names: "Button, ButtonGroup" },
      {
        id: "data_display",
        title: "Data display",
        count: 3,
        names: "DatePicker, DiffReview, RangeCalendar",
      },
      { id: "feedback", title: "Feedback", count: 1, names: "Skeleton" },
    ]);
    expect(JSON.stringify(doc)).not.toContain("Triggers an action");
    expect(doc["notInRegistry"]).toEqual({
      mark: "not in the registry",
      count: 1,
      names: "ApprovalCard",
    });
  });

  it("filters by category id or title and by platform, with one-line descriptions", () => {
    const actions = designComponents({ category: "Actions" }, fakeSources());
    expect(actions["components"]).toEqual([
      {
        name: "Button",
        platforms: ["web", "native"],
        description: "Triggers an action or an event.",
      },
      { name: "ButtonGroup", platforms: ["web", "native"], description: "Groups related buttons." },
    ]);
    // A category filter leaves out the parts that have no category.
    expect(actions["notInRegistry"]).toBeUndefined();
    expect(designComponents({ category: "data display" }, fakeSources())["filter"]).toEqual({
      category: "data_display",
    });

    const native = designComponents({ platform: "native" }, fakeSources());
    expect(native["count"]).toBe(5);
    expect(native["notInRegistry"]).toBeUndefined();
    const web = designComponents({ platform: "web" }, fakeSources());
    expect(web["notInRegistry"]).toEqual([
      { name: "ApprovalCard", platforms: ["web"], description: null, mark: "not in the registry" },
    ]);
  });

  it("fails on an unknown category and names the categories", () => {
    expect(designComponents({ category: "zzz" }, fakeSources())).toMatchObject({
      ok: false,
      error: { code: "unknown-category" },
      categories: ["actions", "data_display", "feedback", "empty"],
    });
  });
});
