/**
 * Stackra file contract:
 * Purpose: `checkRefusalCatalogue(files, read)`, the runtime refusal catalogue gate of `pnpm validate`: every class
 *          under `packages/<category>/<name>/src` that extends `Refusal(...)` has its code in the Runtime section of the
 *          error-code reference, and that section lists no code no class declares. The page is the source of gen's
 *          `ERROR_CODES` (`stackra explain`, the MCP's `explain` tool), so a refusal without a row has no docs and no fix.
 * Boundary: pure apart from `read`. Reads the exported class declarations with a pattern (`export class XError extends Refusal(`), not
 *           a parser: apps/docs's error-code test runs the full AST scan with each code's kind. Tests are skipped. With
 *           no page among `files` (an app) it finds nothing.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); ADR 0140; STA-2853; STA-3950.
 */
import { ERROR_CODES_PAGE_PATH } from "#node/constants/error-codes-page.constant";
import { codeOfRefusalClass } from "#node/functions/code-of-refusal-class.function";

/** An exported refusal class declaration at the start of a line (a class built inside a function is not a code). */
const REFUSAL_CLASS = /^export\s+class\s+([A-Z][A-Za-z0-9]*)\s+extends\s+Refusal\s*\(/gm;

/** Runtime source of a package: `.ts`/`.tsx` under its `src/`, tests and declarations apart. */
const PACKAGE_SOURCE = /^packages\/[^/]+\/[^/]+\/src\/(?:.*\/)?[^/]+\.tsx?$/;

/** A test file or folder, or a declaration file. */
const NOT_SOURCE = /(?:\/__tests__\/|\.test\.tsx?$|\.test-d\.ts$|\.d\.ts$)/;

/**
 * The codes the page's `## Runtime` section lists.
 *
 * @param page - the page's text.
 */
function runtimeRows(page: string): Set<string> {
  const start = page.search(/^## Runtime\s*$/m);
  if (start < 0) return new Set();
  const rest = page.slice(start + 1);
  const end = rest.search(/^## /m);
  const section = end < 0 ? rest : rest.slice(0, end);
  return new Set(
    [...section.matchAll(/^\|\s*`([a-z0-9_]+)`\s*\|/gm)].map((match) => match[1] ?? ""),
  );
}

/**
 * The findings of the runtime refusal catalogue.
 *
 * @param files - repository-relative paths, as `RepoContext.files` lists them.
 * @param read - returns the text of a path.
 * @returns one line per refusal with no row and per row with no refusal.
 * @example
 * checkRefusalCatalogue(files, read); // ["payment_unknown (PaymentUnknownError, packages/…): no row in …"]
 */
export function checkRefusalCatalogue(
  files: readonly string[],
  read: (path: string) => string,
): string[] {
  if (!files.includes(ERROR_CODES_PAGE_PATH)) return [];
  const declared = new Map<string, string>();
  for (const path of files) {
    if (!PACKAGE_SOURCE.test(path) || NOT_SOURCE.test(path)) continue;
    const text = read(path);
    if (!text.includes("Refusal")) continue;
    for (const match of text.matchAll(REFUSAL_CLASS)) {
      const code = codeOfRefusalClass(match[1] ?? "");
      if (code !== undefined && !declared.has(code)) declared.set(code, `${match[1]}, ${path}`);
    }
  }
  const rows = runtimeRows(read(ERROR_CODES_PAGE_PATH));
  const findings: string[] = [];
  for (const [code, where] of declared)
    if (!rows.has(code))
      findings.push(
        `${code} (${where}): no row in the Runtime section of ${ERROR_CODES_PAGE_PATH}; add its cause and fix, then run \`pnpm --filter @figentra/docs error-codes:write\``,
      );
  for (const code of rows)
    if (!declared.has(code))
      findings.push(
        `${code}: listed in the Runtime section of ${ERROR_CODES_PAGE_PATH}, but no Refusal class declares it; remove the row`,
      );
  findings.sort();
  return findings;
}
