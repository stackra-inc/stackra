/**
 * Stackra file contract:
 * Purpose: `RequirementAllowedActions`, which actions a requirement's state allows (start, mark waiting, run the
 *          check, attest, mark done), and which of them is the drawer's one main action.
 * Boundary: types only; `requirementActionsOf` in `#core/functions` works it out from a `RequirementItem`. The server
 *           still decides: this only keeps the parts from offering an action the state cannot take.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12); ADR 0520 (one main action); STA-3735.
 */
import type { RequirementActionKind } from "#contracts/enums/requirement-action-kind.enum";

/** The actions a requirement's state allows. */
export interface RequirementAllowedActions {
  /** True when it can start: not started and nothing blocks it. */
  readonly start: boolean;
  /** True when it can be marked as waiting on the store: in progress. */
  readonly waiting: boolean;
  /** True when its automatic check can run: automatic, started and not done. */
  readonly check: boolean;
  /** True when its question can be answered: attested and not done. */
  readonly attest: boolean;
  /** True when it can be marked done: started, nothing blocks it and its proof is in (an answer, or a passed check). */
  readonly complete: boolean;
  /** The one action drawn as the main action, or null when none is allowed. */
  readonly main: Exclude<RequirementActionKind, "support"> | null;
}
