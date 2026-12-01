/**
 * Stackra file contract:
 * Purpose: `computedTier(changes, rules)`, the lowest tier a diff allows and the paths that set it.
 * Boundary: pure; the floors read the Stackra layout, so other rule sets keep the declared tier (trivial here).
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (tier floors); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { TIER_FLOORS } from "#core/constants/tier-floors.constant";
import { TIER_NEUTRAL_PATH } from "#core/constants/tier-neutral-path.constant";
import type { SpecRules } from "#core/types/spec-rules.type";
import type { TierVerdict } from "#core/types/tier-verdict.type";

/**
 * The lowest tier the diff allows, with its reasons.
 *
 * @param changes - `git diff --name-status` rows: the status letter and the (new) path.
 * @param rules - the rule set.
 * @example
 * computedTier([{ status: "A", path: "packages/a/b/package.json" }], SPEC_RULE_SETS.stackra).tier; // "big"
 */
export function computedTier(
  changes: ReadonlyArray<{ readonly status: string; readonly path: string }>,
  rules: SpecRules,
): TierVerdict {
  let tier = "trivial";
  if (!rules.floors) return { tier, reasons: [] };
  const reasons: string[] = [];
  for (const floor of TIER_FLOORS) {
    const hits = changes.filter(
      ({ status, path }) => !TIER_NEUTRAL_PATH.test(path) && floor.match(status, path),
    );
    if (hits.length === 0) continue;
    if (tier === "trivial") tier = floor.tier;
    if (floor.tier === tier)
      reasons.push(
        `${floor.why}: ${hits
          .map((h) => h.path)
          .slice(0, 3)
          .join(", ")}${hits.length > 3 ? ", …" : ""}`,
      );
  }
  return { tier, reasons };
}
