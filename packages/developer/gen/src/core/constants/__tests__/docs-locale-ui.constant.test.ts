/**
 * Stackra file contract:
 * Purpose: unit tests of `DOCS_LOCALE_UI`: every interface string is keyed the way fumadocs-ui 16 looks it up (the
 *          English text, then one or two parenthesised notes, @fuma-translate's `text(note)` form), so none is a
 *          short key Fumadocs no longer reads (`search`, `toc`, `chooseLanguage`: STA-3395 found the Arabic site
 *          showing English labels because of them); the strings a docs page always shows are there in Arabic; and
 *          no Arabic string is left in English.
 * Boundary: test only; reads the constant, no file system. The authoritative key list is fumadocs-ui's
 *           `dist/.translations/keys.js`, which gen does not depend on; the docs e2e suite checks the rendered labels.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0514 (Fumadocs docs sites); STA-3395.
 */
import { describe, expect, it } from "@stackra/testing";

import { DOCS_LOCALE_UI } from "#core/constants/docs-locale-ui.constant";

/** A fumadocs-ui translation key: the English text, then its note, then optionally `(aria-label)`. */
const FUMADOCS_KEY = /^[^()]+\([^()]+\)(\([^()]+\))?$/;

/** Arabic letters; an Arabic string carries at least one (product names inside it stay in Latin script). */
const ARABIC = /[؀-ۿ]/;

describe("DOCS_LOCALE_UI", () => {
  /** A short key (`search`) is never read by Fumadocs 16, so the page would keep its English label. */
  it("keys every interface string as fumadocs-ui looks it up", () => {
    for (const [code, ui] of Object.entries(DOCS_LOCALE_UI))
      for (const key of Object.keys(ui.translations))
        expect(
          FUMADOCS_KEY.test(key),
          `${code}: "${key}" is not a fumadocs-ui translation key`,
        ).toBe(true);
  });

  /** The labels every docs page shows: search, the table of contents, pagination and the language switch. */
  it("translates the labels every Arabic docs page shows", () => {
    const strings = DOCS_LOCALE_UI["ar"]?.translations ?? {};
    expect(strings).toMatchObject({
      "Search(search trigger)": "ابحث",
      "Open Search(search trigger)(aria-label)": "افتح البحث",
      "On this page(table of contents)": "في هذه الصفحة",
      "Next Page(pagination)": "التالي",
      "Previous Page(pagination)": "السابق",
      "Choose a language(language switcher)": "اختر اللغة",
    });
    for (const [key, value] of Object.entries(strings))
      expect(ARABIC.test(value), `ar: "${key}" is not translated`).toBe(true);
  });
});
