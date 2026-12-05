/**
 * Stackra file contract:
 * Purpose: unit tests of `checkCatalogue` (STA-3297): a clean catalogue passes, and each hole fails it: an exported
 *          folder with no entry (the missing-entry case CI must catch), a platform listed without the export, an
 *          export on a platform the entry leaves out, a wrong subpath (the RichTextEditor import line), a `folders`
 *          name with no props file, and a default stated only in prose.
 * Boundary: in-memory inputs only; reads no file.
 * Runtime: node
 * Governing contract: STA-3297 (the catalogue check must fail on a missing entry).
 */
import { describe, expect, it } from "vitest";

import { checkCatalogue } from "../check-catalogue.function.ts";
import type { CatalogueBarrel } from "../catalogue-barrel.type.ts";
import type { CatalogueCheckInput } from "../catalogue-check-input.type.ts";
import type { ApiDoc } from "../../src/types/api-doc.type.ts";
import type { ComponentEntry } from "../../src/types/component-entry.type.ts";

/** A registry entry with the fields the check reads. */
const entry = (
  slug: string,
  exportName: string,
  extra: Partial<ComponentEntry> = {},
): ComponentEntry =>
  ({
    slug,
    tier: "free",
    category: "actions",
    platforms: ["react", "native"],
    packageName: "@stackra/ui",
    exportName,
    parts: [exportName],
    hero: {},
    examples: [{ id: "usage", card: true }],
    related: [],
    tokens: [],
    keywords: [],
    ...extra,
  }) as ComponentEntry;

/** A barrel that exports `names` from `folders`. */
const barrel = (names: string[], folders: string[]): CatalogueBarrel => ({
  names: new Set(names),
  folders: new Set(folders),
});

/** One API doc with one prop on its main part. */
const doc = (key: string, prop: Partial<ApiDoc["parts"][number]["props"][number]>): ApiDoc => ({
  key,
  platform: "react",
  importLine: "",
  generatedFrom: { propsFiles: [], hash: "" },
  parts: [
    {
      name: "Button",
      props: [
        {
          name: "size",
          type: "string",
          required: false,
          description: "",
          source: "stackra",
          ...prop,
        },
      ],
    },
  ],
});

/** A clean input: Button on both platforms, RichTextEditor on `./rich-text` and native, an internal folder. */
const clean = (): CatalogueCheckInput => ({
  entries: [
    entry("button", "Button"),
    entry("rich-text-editor", "RichTextEditor", { entryPoints: { react: "rich-text" } }),
  ],
  folders: {
    react: ["button", "rich-text-editor", "chart"],
    native: ["button", "rich-text-editor"],
  },
  barrels: {
    react: barrel(["Button"], ["button"]),
    native: barrel(["Button", "RichTextEditor"], ["button", "rich-text-editor"]),
    "rich-text": barrel(["RichTextEditor"], ["rich-text-editor"]),
  },
  docs: [doc("free/button", { default: "md", description: "The size; `md` by default." })],
});

describe("checkCatalogue", () => {
  it("passes a catalogue with no holes and notes the internal folder", () => {
    const report = checkCatalogue(clean());
    expect(report.errors).toEqual([]);
    expect(report.notes).toEqual(["ui/react/chart: internal (not exported), so it needs no entry"]);
  });

  it("fails when an exported folder has no registry entry", () => {
    const input = clean();
    const report = checkCatalogue({
      ...input,
      entries: input.entries.filter((item) => item.slug !== "button"),
    });
    expect(report.errors).toContain(
      "ui/react/button: @stackra/ui/react exports it, but no registry entry reads it " +
        "(add src/registry/components/free/button.ts, or name the folder in an entry's `folders`)",
    );
    expect(report.errors.some((error) => error.startsWith("ui/native/button:"))).toBe(true);
  });

  it("accepts a folder another entry names in `folders`", () => {
    const input = clean();
    const report = checkCatalogue({
      ...input,
      entries: [
        entry("buttons", "Button", { folders: ["button"] }),
        ...input.entries.filter((item) => item.slug !== "button"),
      ],
    });
    expect(report.errors).toEqual([]);
  });

  it("fails a platform listed without the export, and an export on a platform left out", () => {
    const input = clean();
    const listedOnly = checkCatalogue({
      ...input,
      barrels: { ...input.barrels, native: barrel(["RichTextEditor"], ["rich-text-editor"]) },
    });
    expect(listedOnly.errors).toContain(
      "free/button: listed on native, but @stackra/ui/native does not export Button " +
        "(fix the platforms, or name the subpath in `entryPoints`)",
    );
    const leftOut = checkCatalogue({
      ...input,
      entries: [entry("button", "Button", { platforms: ["react"] }), ...input.entries.slice(1)],
    });
    expect(leftOut.errors).toContain(
      "free/button: @stackra/ui/native exports Button, but the entry is not listed on native",
    );
  });

  it("fails the RichTextEditor import line without its `entryPoints`", () => {
    const input = clean();
    const report = checkCatalogue({
      ...input,
      entries: [input.entries[0] as ComponentEntry, entry("rich-text-editor", "RichTextEditor")],
    });
    expect(report.errors).toContain(
      "free/rich-text-editor: listed on react, but @stackra/ui/react does not export RichTextEditor " +
        "(fix the platforms, or name the subpath in `entryPoints`)",
    );
  });

  it("fails a `folders` name that holds no props file, and skips planned entries' platforms", () => {
    const input = clean();
    const report = checkCatalogue({
      ...input,
      entries: [
        ...input.entries,
        entry("ghost", "Ghost", { folders: ["ghost"] }),
        entry("later", "Later", { status: "planned" }),
      ],
    });
    expect(report.errors).toContain("free/ghost: folder ghost has no props file on any platform");
    expect(report.errors.some((error) => error.startsWith("free/later"))).toBe(false);
  });

  it("fails a default stated only in prose, and ignores HeroUI's own rows", () => {
    const input = clean();
    const report = checkCatalogue({
      ...input,
      docs: [
        doc("free/button", {
          description: "The size; it starts small unless told otherwise. Defaults to md.",
        }),
        doc("free/button", { description: "By default, this is `day`.", source: "heroui" }),
      ],
    });
    expect(report.errors).toEqual([
      "free/button (react) Button.size: the description states a default the catalogue cannot read; " +
        "add an `@default` tag",
    ]);
  });

  it("accepts a prose default kept as a note (review M6)", () => {
    const input = clean();
    const report = checkCatalogue({
      ...input,
      docs: [
        doc("free/button", {
          description: "The day it starts from; defaults to today.",
          defaultNote: "today",
        }),
      ],
    });
    expect(report.errors).toEqual([]);
  });

  it("skips a module kit's entries", () => {
    const input = clean();
    const report = checkCatalogue({
      ...input,
      entries: [...input.entries, entry("cart", "Cart", { packageName: "@stackra/commerce" })],
    });
    expect(report.errors).toEqual([]);
  });
});
