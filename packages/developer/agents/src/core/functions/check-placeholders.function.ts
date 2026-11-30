/**
 * Stackra file contract:
 * Purpose: `checkPlaceholders(text, marks)`, what an approval stop approves must not hold (FR-28): a template
 *          placeholder, an empty `(mandatory)` section, or an open question (a `## Open questions` section that does not
 *          start with "None"; a struck item is decided).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-28); ADR 0502; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { prose } from "#core/functions/prose.function";
import { sectionsOf } from "#core/functions/sections-of.function";
import { stripComments } from "#core/functions/strip-comments.function";

/**
 * The placeholders, empty sections and open questions left.
 *
 * @param text - spec.md or plan.md.
 * @param marks - the templates' placeholders.
 * @example
 * checkPlaceholders("## Open questions\nNone.", new Set()); // []
 */
export function checkPlaceholders(text: string, marks: ReadonlySet<string>): string[] {
  const body = prose(stripComments(text));
  const problems: string[] = [];
  for (const mark of marks)
    if (body.includes(mark)) problems.push(`the template placeholder \`${mark}\` remains`);
  for (const { title, text: part } of sectionsOf(body, /\(mandatory/))
    if (!part.split("\n").some((l) => l.trim() && !/^#{1,6} /.test(l)))
      problems.push(`the mandatory section \`${title}\` is empty`);
  for (const { text: part } of sectionsOf(body, /^Open questions\b/i)) {
    const open = part.trim();
    if (!open || /^none\b/i.test(open)) continue;
    const items = open.split("\n").filter((l) => /^\s*(?:[-*]|\d+\.) /.test(l));
    for (const q of items.length ? items : [open.split("\n")[0] ?? ""]) {
      const said = q.replace(/^\s*(?:[-*]|\d+\.) /, "").trim();
      if (!said.startsWith("~~"))
        problems.push(`an open question remains: "${said}" (decide it before the approval)`);
    }
  }
  return problems;
}
