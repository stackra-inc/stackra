/**
 * Stackra file contract:
 * Purpose: `SpecRules`, which optional rule families a repository's specs are held to (`SPEC_RULE_SETS`).
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0502; ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** The switches of one rule set. */
export type SpecRules = {
  /** The `## Impact` questionnaire is answered before planning. */
  readonly impact: boolean;

  /** plan.md carries a Constitution Check and the three deploy-mode rows. */
  readonly constitution: boolean;

  /** Every live FR is validated by a `P-###` property of plan.md, or marked example-only. */
  readonly properties: boolean;

  /** Every task names a `route:` that `.agents/routing.yaml` declares. */
  readonly routes: boolean;

  /** The Stackra layout's tier floors apply to a diff. */
  readonly floors: boolean;
};
