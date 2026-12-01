/**
 * Stackra file contract:
 * Purpose: `definedIds(text, prefix)`, the ids a document defines as `- **FR-001**: …` lines, split into live ones and
 *          struck ones (`~~FR-001~~`, an amendment).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { stripComments } from "#core/functions/strip-comments.function";

/**
 * The live and the struck ids.
 *
 * @param text - the document.
 * @param prefix - the id prefix, a regular-expression source (`FR`, `(?:FR|SC)`).
 * @example
 * definedIds("- **FR-001**: a\n- ~~**FR-002**~~: b", "FR").live; // Set { "FR-001" }
 */
export function definedIds(
  text: string,
  prefix: string,
): { readonly live: Set<string>; readonly struck: Set<string> } {
  const live = new Set<string>();
  const struck = new Set<string>();
  const re = new RegExp(`^\\s*[-*] (~~)?\\*\\*(${prefix}-\\d+)\\*\\*(~~)?(.*)$`, "gm");
  for (const m of stripComments(text).matchAll(re)) {
    const id = m[2] ?? "";
    if (m[1] || m[3] || /^\s*~~/.test(m[4] ?? "")) struck.add(id);
    else live.add(id);
  }
  return { live, struck };
}
