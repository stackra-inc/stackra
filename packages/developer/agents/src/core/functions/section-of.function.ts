/**
 * Stackra file contract:
 * Purpose: `sectionOf(text, name)`, the text under a spec document's `## <name>` heading, down to the next `## `.
 * Boundary: pure; HTML comments are stripped first.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; ADR 0502; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { stripComments } from "#core/functions/strip-comments.function";

/**
 * The section's text, or undefined when the heading is absent.
 *
 * @param text - the document.
 * @param name - the heading's name; it matches at a word boundary (`Impact` matches `## Impact (Stackra)`).
 * @example
 * sectionOf("## Impact\n- a\n## Next\n", "Impact"); // "- a\n"
 */
export function sectionOf(text: string, name: string): string | undefined {
  return new RegExp(`^## ${name}\\b[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m").exec(
    stripComments(text),
  )?.[1];
}
