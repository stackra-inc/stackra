/**
 * Stackra file contract:
 * Purpose: `templatePlaceholders(templates)`, the `[…]` placeholders and `$ARGUMENTS` of the spec and plan templates
 *          (FR-28); a checkbox, `[P]` and `[NEEDS CLARIFICATION` are not placeholders, and nor is a link.
 * Boundary: pure; the caller reads the templates.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-28); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { prose } from "#core/functions/prose.function";
import { stripComments } from "#core/functions/strip-comments.function";

/**
 * The placeholders the templates hold.
 *
 * @param templates - the templates' texts.
 * @example
 * templatePlaceholders(["# [FEATURE NAME]\n- [ ] T001"]); // Set { "[FEATURE NAME]" }
 */
export function templatePlaceholders(templates: readonly string[]): Set<string> {
  const text = templates.join("\n");
  return new Set(
    [...prose(stripComments(text)).matchAll(/\[[^\]\n]+\](?![([:])|\$ARGUMENTS/g)]
      .map((m) => m[0])
      .filter((m) => !/^\[(?:[ xX~P-]\]|NEEDS CLARIFICATION)/.test(m)),
  );
}
