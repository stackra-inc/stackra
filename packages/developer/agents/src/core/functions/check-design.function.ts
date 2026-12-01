/**
 * Stackra file contract:
 * Purpose: `checkDesign(text, where, level)`, a design's sections: each `DESIGN_SECTIONS` name is a heading of the
 *          level with something under it.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (decision 7); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { DESIGN_SECTIONS } from "#core/constants/design-sections.constant";
import { stripComments } from "#core/functions/strip-comments.function";

/**
 * The design sections that are missing or empty.
 *
 * @param text - the plan, or a small spec's `## Design` section.
 * @param where - how messages name it (`plan.md`).
 * @param level - `##` in a plan, `###` in a small spec.
 * @example
 * checkDesign(plan, "plan.md", "##"); // []
 */
export function checkDesign(text: string, where: string, level: "##" | "###"): string[] {
  const body = stripComments(text);
  const problems: string[] = [];
  for (const name of DESIGN_SECTIONS) {
    const section = new RegExp(
      `^${level} ${name}\\b[^\\n]*\\n([\\s\\S]*?)(?=^#{2,3} |(?![\\s\\S]))`,
      "m",
    ).exec(body);
    if (section === null)
      problems.push(`${where}: the design has no \`${level} ${name}\` section (ADR 0502)`);
    else if ((section[1] ?? "").trim() === "")
      problems.push(
        `${where}: \`${level} ${name}\` is empty (write "none" when it does not apply)`,
      );
  }
  return problems;
}
