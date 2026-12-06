/**
 * Stackra file contract:
 * Purpose: unit tests of `DOCS_LOCALE_UI`: every interface string is keyed the way fumadocs-ui 16.17.9 looks it up (a
 *          key from its `dist/.translations/keys.js`, copied below as FUMADOCS_KEYS), so none is a short key Fumadocs no
 *          longer reads (`search`, `toc`, `chooseLanguage`: STA-3395 found the Arabic site showing English labels
 *          because of them) or a misspelt one; every key is translated except the two left out on purpose; the strings
 *          a docs page always shows are there in Arabic; and no Arabic string is left in English or carries a bidi
 *          control character.
 * Boundary: test only; reads the constant, no file system. gen does not depend on fumadocs-ui, so its key list is
 *           copied here: a Fumadocs upgrade that renames keys updates FUMADOCS_KEYS and DOCS_LOCALE_UI together, and the
 *           docs e2e suite checks the rendered Arabic labels against the installed version.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0514 (Fumadocs docs sites); STA-3395.
 */
import { describe, expect, it } from "@stackra/testing";

import { DOCS_LOCALE_UI } from "#core/constants/docs-locale-ui.constant";

/** fumadocs-ui 16.17.9's translation keys (`dist/.translations/keys.js`), the version the workspace catalog pins. */
const FUMADOCS_KEYS: ReadonlySet<string> = new Set([
  "Ask AI(AI chat button)",
  "Back to Home(404 page)",
  "Choose a language(language switcher)",
  "Choose a language(language switcher)(aria-label)",
  "Close Banner(banner)(aria-label)",
  "Close Search(search dialog)(aria-label)",
  "Close Sidebar(aria-label)",
  "Close Sidebar(sidebar)(aria-label)",
  "Close(image zoom)(aria-label)",
  "Collapse Sidebar(sidebar)(aria-label)",
  "Copied Anchor Link(heading anchor)(aria-label)",
  "Copied Link(accordion)(aria-label)",
  "Copied Markdown(page actions)",
  "Copied Text(code block)(aria-label)",
  "Copy Anchor Link(heading anchor)(aria-label)",
  "Copy Link(accordion)(aria-label)",
  "Copy Markdown(page actions)",
  "Copy Text(code block)(aria-label)",
  "Dark(theme switcher)(aria-label)",
  "Default(type table)",
  "Edit on GitHub(edit page)",
  "Hide Sidebar(sidebar)",
  "Image Viewer(image zoom)(aria-label)",
  "Last updated on(page footer)",
  "Layout Tab(layout tab trigger)",
  "Light(theme switcher)(aria-label)",
  "Next Image(image zoom)(aria-label)",
  "Next Page(pagination)",
  "No Headings(table of contents)",
  "No results found(search dialog)",
  "On this page(table of contents)",
  "Open Search(search trigger)(aria-label)",
  "Open Sidebar(sidebar)(aria-label)",
  "Open in ChatGPT(page actions)",
  "Open in Claude(page actions)",
  "Open in Cursor(page actions)",
  "Open in GitHub(page actions)",
  "Open in Scira AI(page actions)",
  "Open(page actions)",
  "Page Not Found(404 page)",
  "Parameters(type table)",
  "Previous Image(image zoom)(aria-label)",
  "Previous Page(pagination)",
  "Prop(type table)",
  "Read {url}, I want to ask questions about it.(page actions)",
  "Returns(type table)",
  "Search failed(search dialog)",
  "Search failed, showing results for {query}(search dialog)",
  "Search(search dialog)",
  "Search(search trigger)",
  "Show Sidebar(sidebar)",
  "System(theme switcher)(aria-label)",
  "Table of Contents(inline table of contents)",
  "The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.(404 page)",
  "Toggle Menu(mobile menu)(aria-label)",
  "Toggle Theme(theme switcher)(aria-label)",
  "Type(type table)",
  "View as Markdown(page actions)",
  "displayName",
]);

/** The keys left out on purpose: these sites have no layout tabs, and the switch shows each locale's own label. */
const LEFT_OUT: ReadonlySet<string> = new Set(["Layout Tab(layout tab trigger)", "displayName"]);

/** Arabic letters; an Arabic string carries at least one (product names inside it stay in Latin script). */
const ARABIC = /[\u0600-\u06FF]/;

/** Bidi embedding, override and isolate controls and directional marks: none belongs in a stored string. */
const BIDI_CONTROL = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/;

describe("DOCS_LOCALE_UI", () => {
  /** A short key (`search`) or a misspelt one is never read by Fumadocs, so the page would keep its English label. */
  it("keys every interface string as fumadocs-ui 16.17.9 looks it up, and translates all but those left out", () => {
    for (const [code, ui] of Object.entries(DOCS_LOCALE_UI)) {
      const keys = new Set(Object.keys(ui.translations));
      for (const key of keys)
        expect(
          FUMADOCS_KEYS.has(key),
          `${code}: "${key}" is not a fumadocs-ui translation key`,
        ).toBe(true);
      const missing = [...FUMADOCS_KEYS].filter((key) => !keys.has(key) && !LEFT_OUT.has(key));
      expect(missing, `${code}: Fumadocs strings with no translation`).toEqual([]);
    }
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
    for (const [key, value] of Object.entries(strings)) {
      expect(ARABIC.test(value), `ar: "${key}" is not translated`).toBe(true);
      expect(BIDI_CONTROL.test(value), `ar: "${key}" carries a bidi control character`).toBe(false);
    }
  });
});
