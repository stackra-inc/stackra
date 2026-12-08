/**
 * Stackra file contract:
 * Purpose: `EnsureOutcome`, what one idempotent port call did: created, altered or left unchanged, with the names of
 *          the statements or playbook tasks it ran.
 * Boundary: type only; `steps` names statements, never their secret arguments (a SCRAM verifier is shown as
 *           `<verifier>`).
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** The answer of an idempotent write. */
export interface EnsureOutcome {
  /** `unchanged` when the live state already matched. */
  readonly status: "created" | "altered" | "unchanged";
  /** One short line per statement or task run (`CREATE ROLE pay_main_production_app`); never a value. */
  readonly steps: readonly string[];
}
