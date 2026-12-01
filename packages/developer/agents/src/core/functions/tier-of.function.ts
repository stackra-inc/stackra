/**
 * Stackra file contract:
 * Purpose: `tierOf(text)`, the tier a spec declares in its `**Tier**:` header.
 * Boundary: pure; an unknown word reads as no tier.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (spec tiers); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { SPEC_TIERS } from "#core/constants/spec-tiers.constant";
import { stripComments } from "#core/functions/strip-comments.function";

/**
 * The tier, or undefined for a spec written before tiers.
 *
 * @param text - spec.md's text.
 * @example
 * tierOf("**Tier**: Feature"); // "feature"
 */
export function tierOf(text: string): string | undefined {
  const tier = /^\*\*Tier\*\*:\s*([A-Za-z]+)/m.exec(stripComments(text))?.[1]?.toLowerCase();
  return tier !== undefined && SPEC_TIERS.includes(tier) ? tier : undefined;
}
