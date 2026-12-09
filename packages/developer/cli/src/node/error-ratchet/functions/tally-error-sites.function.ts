/**
 * Stackra file contract:
 * Purpose: `tallyErrorSites(diagnostics, dirs, rules)`, the error-ratchet counts from oxlint's JSON diagnostics: each
 *          diagnostic of a ratchet rule is counted against the member directory that holds its file (the longest
 *          matching directory, so a nested member wins over its parent).
 * Boundary: pure. A diagnostic of another rule, or of a file outside every member, is ignored. oxlint names a JS
 *           plugin rule `stackra(no-raw-throw)` and a built-in one `eslint(rule)`; both forms are matched by the part
 *           after the slash in `ErrorRatchetRule.oxlint`.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); STA-3950.
 */
import type { ErrorRatchetCounts } from "#node/error-ratchet/types/error-ratchet-counts.type";
import type { ErrorRatchetRule } from "#node/error-ratchet/types/error-ratchet-rule.type";
import { sorted } from "#node/functions/sorted.function";

/** The parts of one oxlint JSON diagnostic the tally reads. */
type Diagnostic = { readonly code?: string; readonly filename?: string };

/**
 * Counts the ratchet rules' diagnostics per member.
 *
 * @param diagnostics - oxlint's `-f json` diagnostics, with filenames relative to the workspace root.
 * @param dirs - the member directories, repository-relative.
 * @param rules - the rules to count.
 * @returns rule name to member directory to count, members with no site left out.
 * @example
 * tallyErrorSites([{ code: "stackra(no-raw-throw)", filename: "packages/a/b/src/x.ts" }], ["packages/a/b"], rules);
 * // { "no-raw-throw": { "packages/a/b": 1 }, "no-silent-catch": {} }
 */
export function tallyErrorSites(
  diagnostics: readonly Diagnostic[],
  dirs: readonly string[],
  rules: readonly ErrorRatchetRule[],
): ErrorRatchetCounts {
  // Longest first, so `packages/a/b-c` never takes a file of `packages/a/b-c/d`'s own member.
  const members = sorted(dirs, (a, b) => b.length - a.length);
  const counts: Record<string, Record<string, number>> = Object.fromEntries(
    rules.map((rule) => [rule.name, {}]),
  );
  for (const { code = "", filename = "" } of diagnostics) {
    const rule = rules.find((candidate) => {
      const [, short = candidate.oxlint] = candidate.oxlint.split("/");
      return code.endsWith(`(${short})`);
    });
    if (rule === undefined) continue;
    const path = filename.replaceAll("\\", "/").replace(/^\.\//, "");
    const dir = members.find((member) => path.startsWith(`${member}/`));
    if (dir === undefined) continue;
    const perRule = counts[rule.name] ?? {};
    perRule[dir] = (perRule[dir] ?? 0) + 1;
    counts[rule.name] = perRule;
  }
  return counts;
}
