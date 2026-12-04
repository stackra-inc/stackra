/**
 * Stackra file contract:
 * Purpose: `NOT_INSTALLED_OUTCOME`, the one outcome every `stackra check` phase returns when its tool cannot start
 *          (`runCaptured` resolved undefined): no findings, the skip reason "not installed" for the table, and the typed
 *          mark `notInstalled: true` that `runCheck` reads to fail closed in CI. The mark, not the text, decides, so a
 *          reworded reason can never turn a CI failure back into a silent skip.
 * Boundary: data only; frozen, so no phase can change it for the others.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); the CI/CD inventory of 2026-12-04 (section 5, item 1: fail closed in
 *                     CI); front-door review of 2026-12-04 (L2).
 */
import type { PhaseOutcome } from "#node/types/phase-outcome.type";

/** A phase whose tool is not installed. */
export const NOT_INSTALLED_OUTCOME: PhaseOutcome = Object.freeze({
  findings: Object.freeze([]),
  skipped: "not installed",
  notInstalled: true,
});
