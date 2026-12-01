/**
 * Stackra file contract:
 * Purpose: `checkComponents(plan)`, FR-27: each component (a `###` under `## Components`) has a folder tree and its
 *          interface declarations.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-27, AC-29); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { designLacks } from "#core/functions/design-lacks.function";
import { sectionOf } from "#core/functions/section-of.function";

/**
 * The components that lack a tree or an interface.
 *
 * @param plan - plan.md's text.
 * @example
 * checkComponents("## Components\n### Gate\n```text\na.ts\n```\n```ts\nfunction a(): void;\n```\n"); // []
 */
export function checkComponents(plan: string): string[] {
  const section = sectionOf(plan, "Components") ?? "";
  const problems: string[] = [];
  for (const [, name = "", part = ""] of section.matchAll(
    /^### (.+)\n([\s\S]*?)(?=^### |(?![\s\S]))/gm,
  ))
    for (const lack of designLacks(part))
      problems.push(`plan.md: component \`${name.trim()}\` has ${lack} (FR-27)`);
  return problems;
}
