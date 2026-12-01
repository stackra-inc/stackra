/**
 * Stackra file contract:
 * Purpose: `testsText(root)`, the text of every tracked test file in a `__tests__/` folder
 *          (`<name>.test.{js,ts,mjs,…}`), joined, for `@covers` lookups by the trace and the bug lane.
 * Boundary: runs `git ls-files` and reads the files it lists.
 * Runtime: node
 * Governing contract: ADR 0022 (test placement); ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { join } from "node:path";

import { gitOutput } from "#node/functions/git-output.function";
import { readIf } from "#node/functions/read-if.function";

/**
 * The joined text of the test files.
 *
 * @param root - the repository's root.
 * @returns the test files' text, newline-joined.
 * @example
 * testsText("/repo").includes("@covers sta-1:FR-001"); // true when a test carries it
 */
export function testsText(root: string): string {
  return (gitOutput(root, ["ls-files", "*__tests__/*"]) ?? "")
    .split("\n")
    .filter((f) => /\.test\.[cm]?[jt]sx?$/.test(f))
    .map((f) => readIf(join(root, f)))
    .join("\n");
}
