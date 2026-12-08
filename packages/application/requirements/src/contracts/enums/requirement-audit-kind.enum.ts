/**
 * Stackra file contract:
 * Purpose: `RequirementAuditKind`, what one entry of a requirement's audit trail records.
 * Boundary: codes only; every change to a scope's progress writes exactly one append-only audit entry of one of these
 *           kinds, with who did it and when (`RequirementProgressService`).
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("per-scope requirement status with an audit trail").
 */
import { Enum } from "@stackra/contracts";

/**
 * The history query lists them newest first.
 *
 * @example
 * entries.filter((entry) => entry.kind === RequirementAuditKind.Attested);
 */
export const RequirementAuditKind = Enum.of({
  /** The member started the requirement. */
  Started: ["started", {}],
  /** The member recorded an answer; the entry carries it. */
  Attested: ["attested", {}],
  /** The member said they are waiting on the store; the entry carries the member's note, if any. */
  Waiting: ["waiting", {}],
  /** The requirement was marked done. */
  Completed: ["completed", {}],
  /** An automatic check passed; the entry carries its code. */
  CheckPassed: ["check_passed", {}],
  /** An automatic check failed; the entry carries its code. */
  CheckFailed: ["check_failed", {}],
  /** The member opened a support conversation about it; the entry carries the conversation id. */
  SupportRequested: ["support_requested", {}],
  /** A Notify reminder went out because the member was waiting on themselves. */
  Reminded: ["reminded", {}],
  /** A done requirement went back to in progress (a later check failed). */
  Reopened: ["reopened", {}],
});

/** One of the codes above. */
export type RequirementAuditKind = Enum.Value<typeof RequirementAuditKind>;
