/**
 * Stackra file contract:
 * Purpose: `checkTier(context)`, a declared tier below the computed one; a branch with no spec declares trivial.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (tier floors); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { SPEC_TIERS } from "#core/constants/spec-tiers.constant";

/**
 * The problem, if any.
 *
 * @param context - the declared tier (undefined: no spec), the computed one and its reasons.
 * @example
 * checkTier({ declared: "small", computed: "big", reasons: ["a new service or package: x"] }); // one problem
 */
export function checkTier(context: {
  readonly declared?: string | undefined;
  readonly computed: string;
  readonly reasons?: readonly string[];
}): string[] {
  const { declared, computed, reasons = [] } = context;
  const tier = declared ?? "trivial";
  if (SPEC_TIERS.indexOf(tier) >= SPEC_TIERS.indexOf(computed)) return [];
  return [
    `tier: the diff needs at least ${computed} (${reasons.join("; ")}), but the ${
      declared === undefined ? "branch has no spec (trivial)" : `spec declares ${tier}`
    } (ADR 0502)`,
  ];
}
