/**
 * Stackra file contract:
 * Purpose: `DecisionOutcome`, what the decision service answers for one press: accepted, with the run to resume and
 *          how, or refused with the code the surface shows.
 * Boundary: a type only. A refusal never says more than its code.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24).
 */
import type { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";

/** The service's answer to a press. */
export type DecisionOutcome =
  | {
      readonly ok: true;
      /** The thread the run answers in. */
      readonly threadId: string;
      /** The parked run. */
      readonly runId: string;
      /** True for approve; change and reject resume as a denial. */
      readonly granted: boolean;
      /** The edit request of a `change`, which the model sees as the next turn. */
      readonly change?: string | undefined;
    }
  | { readonly ok: false; readonly code: AssistantRefusal };
