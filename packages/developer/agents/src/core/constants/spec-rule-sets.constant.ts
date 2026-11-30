/**
 * Stackra file contract:
 * Purpose: `SPEC_RULE_SETS`, the rules each spec template family satisfies: `stackra` adds the Impact questionnaire,
 *          the Constitution Check, deploy modes, correctness properties, task routes and the tier floors to what
 *          `neutral` keeps (the issue key, the clarifications marker, statuses, tiers, approvals, EARS criteria and the
 *          design sections).
 * Boundary: a frozen value; `.agents/agents.yaml`'s `specs.rules` picks one.
 * Runtime: isomorphic
 * Governing contract: ADR 0502; ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { SpecRules } from "#core/types/spec-rules.type";

/** The rule sets by name. */
export const SPEC_RULE_SETS: Readonly<Record<"stackra" | "neutral", SpecRules>> = Object.freeze({
  stackra: { impact: true, constitution: true, properties: true, routes: true, floors: true },
  neutral: { impact: false, constitution: false, properties: false, routes: false, floors: false },
});
