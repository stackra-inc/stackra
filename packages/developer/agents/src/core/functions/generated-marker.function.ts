/**
 * Stackra file contract:
 * Purpose: `generatedMarker(sourceRel)`, the HTML comment a generated Markdown file carries after its front matter: it
 *          names its source and its writer, and it is how sync knows the file is its own to rewrite.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decision 10); STA-2941.
 */
import { GENERATED_BY } from "#core/constants/generated-by.constant";

/**
 * The marker comment that names the source.
 *
 * @param sourceRel - the source's repository-relative path.
 * @returns the comment line.
 * @example
 * generatedMarker(".agents/agents/a.md"); // "<!-- generated from .agents/agents/a.md by stackra agents sync — … -->"
 */
export function generatedMarker(sourceRel: string): string {
  return `<!-- generated from ${sourceRel} by ${GENERATED_BY} — edit the source, not this file -->`;
}
