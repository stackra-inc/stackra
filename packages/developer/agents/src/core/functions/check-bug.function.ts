/**
 * Stackra file contract:
 * Purpose: `checkBug(folder, tests, keys, bugsDir)`, the bug lane: a `<bugsDir>/<key>-<slug>/` folder has a regression
 *          test tagged `@covers <key>:BUG`.
 * Boundary: pure; `tests` is the text of the repository's test files.
 * Runtime: isomorphic
 * Governing contract: ADR 0120 (bug lane); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { KeyScheme } from "#core/types/key-scheme.type";

/**
 * The bug folder's problems; empty when it is tested.
 *
 * @param folder - the bug folder's name.
 * @param tests - the test files' text.
 * @param keys - the key scheme.
 * @param bugsDir - the bug folders' parent (`.agents/specs/bugs`).
 * @returns one problem when the folder is misnamed or untested.
 * @example
 * checkBug("sta-7-crash", "// @covers sta-7:BUG", keys, ".agents/specs/bugs"); // []
 */
export function checkBug(
  folder: string,
  tests: string,
  keys: KeyScheme,
  bugsDir: string,
): string[] {
  const key = keys.folderKey(folder);
  if (!key) return [`${bugsDir}/${folder}: folder is not \`<key>-<slug>\``];
  return new RegExp(String.raw`@covers[^\n]*(?<![a-z0-9])${key}:BUG\b`, "i").test(tests)
    ? []
    : [`${bugsDir}/${folder}: no regression test carries \`@covers ${key}:BUG\``];
}
