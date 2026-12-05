/**
 * Stackra file contract:
 * Purpose: `DecisionKind`, what a decision put to the person is: an approval of a write, an ask (`ask_user`), a plan
 *          to approve, a budget overrun, or an approval by someone other than the asker.
 * Boundary: an enum (`Enum.of`), snake_case codes (ADR 0231). Each `DecisionRequest` carries one; the widget draws the
 *           card the kind names (phase 2).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 23); the approved kit plan, section 8.3.
 */
import { Enum } from "@stackra/contracts";

/**
 * A decision's kind.
 *
 * @example
 * if (request.kind === DecisionKind.NamedApproval) showApproverLine(request);
 */
export const DecisionKind = Enum.of({
  /** A write tool waits for the person's press. */
  Approval: "approval",
  /** The assistant asks the person a question back. */
  Ask: "ask",
  /** A plan waits for approval before anything runs. */
  Plan: "plan",
  /** A run would go over its budget. */
  Budget: "budget",
  /** Someone other than the asker approves (a named approver). */
  NamedApproval: "named_approval",
});

/** One of the codes above. */
export type DecisionKind = Enum.Value<typeof DecisionKind>;
