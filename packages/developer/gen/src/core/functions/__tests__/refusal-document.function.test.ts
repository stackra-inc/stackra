/**
 * Stackra file contract:
 * Purpose: unit tests of `refusalDocument`: one row per catalogue entry, sorted by code, each with the entry's text,
 *          phase and severity and a docs anchor of `REFUSALS_DOCS_URL#<code>`; the count matches; and the
 *          `refusals.json` shipped at the package root is byte for byte what `stackra refusals` writes from it
 *          (`formatJson`, oxfmt's shape).
 * Boundary: test only; reads the committed `refusals.json` from disk.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 question 8 (the published refusal catalogue).
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";

import { REFUSAL_CATALOGUE } from "#core/constants/refusal-catalogue.constant";
import { REFUSALS_DOCS_URL } from "#core/constants/refusals-docs-url.constant";
import { REFUSALS_FILE } from "#core/constants/refusals-file.constant";
import { formatJson } from "#core/functions/format-json.function";
import { refusalDocument } from "#core/functions/refusal-document.function";

/** The gen package root, where the published file ships. */
const PACKAGE_ROOT = new URL("../../../../", import.meta.url);

describe(refusalDocument, () => {
  const document = refusalDocument();

  it("lists every catalogue entry once, sorted by code", () => {
    const codes = document.refusals.map((row) => row.code);
    expect(codes).toEqual(Object.keys(REFUSAL_CATALOGUE).toSorted());
    expect(document.count).toBe(codes.length);
  });

  it("copies each entry and anchors it on the docs page by its code", () => {
    const row = document.refusals.find((each) => each.code === "identity_collision");
    expect(row).toEqual({
      code: "identity_collision",
      ...REFUSAL_CATALOGUE.identity_collision,
      docs: `${REFUSALS_DOCS_URL}#identity_collision`,
    });
    expect(
      document.refusals.every((each) => each.docs === `${REFUSALS_DOCS_URL}#${each.code}`),
    ).toBe(true);
  });

  it("names the package and the docs page and carries no version", () => {
    expect(document).toMatchObject({ package: "@stackra/gen", docs: REFUSALS_DOCS_URL });
    expect(Object.keys(document)).toEqual(["notice", "package", "docs", "count", "refusals"]);
  });

  it("is what the shipped refusals.json holds (run `stackra refusals` when this fails)", () => {
    const shipped = readFileSync(new URL(REFUSALS_FILE, PACKAGE_ROOT), "utf8");
    expect(shipped).toBe(formatJson(document));
  });
});
