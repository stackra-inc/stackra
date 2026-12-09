/**
 * Stackra file contract:
 * Purpose: the framework names no product's assistant (owner's ruling of 2026-12-09, STA-3880). Stackra's AI parts are
 *   generic (`AssistantProvider`, `assistant-*` parts, `ui::assistant.*` words, `--assistant-*` tokens), and a product
 *   passes its own name, mark and words through `AssistantIdentityProvider`. This ratchet refuses the name of the
 *   Figentra assistant that used to live here anywhere under `packages/`: in a tracked path or in a file's text, in any
 *   case form a name takes (lower, capitalised, upper, kebab, snake, camel and Pascal parts), and in Arabic script.
 * Boundary: test only; reads the tracked files under `packages/`. A package's CHANGELOG.md is history and may mention
 *   the rename, so it is left out. Matching is by word part, not by raw letters, so ordinary words that merely hold the
 *   four letters across a camel boundary (`paymentAmount`, `NotAModel`) or inside a word (Spanish `aceptamos`) pass.
 * Runtime: node (node --test, in `pnpm validate`)
 * Governing contract: the owner's ruling of 2026-12-09 (no Tamo in Stackra); STA-3880; ADR 0507 (as amended by
 *   STA-3880).
 * Secrets: none.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "..", "..", "..");

/**
 * The retired name as a word part: lower case where no lower-case letter comes before it (`ask-tamo`, `tamo_menu`,
 * `tamoClient`), capitalised anywhere (`TamoProvider`, `useTamoSlot`), upper case where no capital comes before it
 * (`TAMO_KEYS`, `FREE_TAMO_MENU`), and the Arabic spelling.
 */
const NAME = /(?<![a-z])tamo|Tamo|(?<![A-Z])TAMO|تامو/u;

/** Room for the whole listing of tracked files under `packages/` (several MB). */
const MAX_LISTING = 64 * 1024 * 1024;

/** A package changelog: release history, which may record the rename. */
const HISTORY = /(^|\/)CHANGELOG\.md$/;

/**
 * Where a text names the retired assistant.
 * @param {string} text
 * @returns {number[]} the 1-based numbers of the lines that do
 */
export function namedLines(text) {
  return text.split("\n").flatMap((line, index) => (NAME.test(line) ? [index + 1] : []));
}

test("namedLines finds the name in every case form and passes words that only hold its letters", () => {
  assert.deepEqual(
    namedLines(
      [
        "import { TamoProvider } from 'x';",
        "useTamoSlot();",
        "TAMO_KEYS.ui.tamo.ask",
        '<div data-slot="tamo-mark" />',
        "اسأل تامو",
        "FREE_TAMO_MENU",
      ].join("\n"),
    ),
    [1, 2, 3, 4, 5, 6],
  );
  assert.deepEqual(
    namedLines(
      [
        "const paymentAmount = 1;",
        "class NotAModel {}",
        "const dataMount = 0;",
        "Aceptamos la invitación.",
        "useAssistantSlot();",
      ].join("\n"),
    ),
    [],
  );
});

test("no path and no text under packages/ names the retired assistant", () => {
  const files = execFileSync("git", ["ls-files", "-z", "--", "packages"], {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: MAX_LISTING,
  })
    .split("\0")
    .filter((path) => path !== "" && !HISTORY.test(path));
  const problems = files.flatMap((path) => {
    if (NAME.test(path)) return [`${path}: the path`];
    let text;
    try {
      text = readFileSync(join(ROOT, path), "utf8");
    } catch {
      // Deleted in the working tree but still in the index: nothing to read.
      return [];
    }
    return namedLines(text).map((line) => `${path}:${line}`);
  });
  assert.deepEqual(problems, []);
});
