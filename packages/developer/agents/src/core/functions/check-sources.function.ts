/**
 * Stackra file contract:
 * Purpose: `checkSources(text)`, FR-26: a `### Sources` section, and every live FR cited in it by id or in a range
 *          ("FR-1 to FR-12").
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-26, AC-28); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { definedIds } from "#core/functions/defined-ids.function";
import { sectionsOf } from "#core/functions/sections-of.function";
import { stripComments } from "#core/functions/strip-comments.function";

/**
 * The missing sources section and the uncited FRs.
 *
 * @param text - spec.md's text.
 * @example
 * checkSources("- **FR-001**: a\n### Sources\n- FR-001: ADR 0502"); // []
 */
export function checkSources(text: string): string[] {
  const sources = sectionsOf(stripComments(text), /^Sources\b/)[0]?.text.trim() ?? "";
  if (!sources || /^none\.?$/i.test(sources))
    return [
      "spec.md: no `### Sources` section naming the files, ADRs, commands and issues the spec rests on (FR-26)",
    ];
  const cited = new Set<number>();
  for (const m of sources.matchAll(/\bFR-(\d+)(?:\s*(?:to|through|–|—)\s*(?:FR-)?(\d+))?/g)) {
    const from = Number(m[1]);
    const to = m[2] === undefined ? from : Number(m[2]);
    for (let n = from; n <= Math.min(to, from + 999); n++) cited.add(n);
  }
  return [...definedIds(text, "FR").live]
    .filter((fr) => !cited.has(Number(fr.slice(3))))
    .map(
      (fr) =>
        `spec.md: ${fr} cites no source (name it in \`### Sources\`, alone or in a range such as "FR-1 to FR-12")`,
    );
}
