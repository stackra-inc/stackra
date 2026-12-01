/**
 * Stackra file contract:
 * Purpose: `checkCriteria(text)`, a tiered spec's acceptance criteria: an `## Acceptance criteria` section of
 *          `- **AC-###**:` lines, each in an EARS form.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (acceptance criteria); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { EARS_CRITERION } from "#core/constants/ears-criterion.constant";
import { definedLines } from "#core/functions/defined-lines.function";
import { stripComments } from "#core/functions/strip-comments.function";

/**
 * The acceptance criteria that are missing or not EARS.
 *
 * @param text - spec.md's text.
 * @example
 * checkCriteria("## Acceptance criteria\n- **AC-001**: WHEN x THE y SHALL z"); // []
 */
export function checkCriteria(text: string): string[] {
  if (!/^## Acceptance criteria\b/m.test(stripComments(text)))
    return [
      "spec.md: a tiered spec has an `## Acceptance criteria` section of EARS criteria (ADR 0502)",
    ];
  const lines = definedLines(text, "AC");
  if (lines.size === 0)
    return ["spec.md: `## Acceptance criteria` has no `- **AC-###**:` criterion (ADR 0502)"];
  const problems: string[] = [];
  for (const [id, rest] of lines)
    if (!EARS_CRITERION.test(rest.replace(/^\s*:\s*/, "").trim()))
      problems.push(
        `spec.md: ${id} is not EARS ("WHEN <event> THE <system> SHALL <response>", or the IF ... THEN, WHILE, WHERE or THE ... SHALL form)`,
      );
  return problems;
}
