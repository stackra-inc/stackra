/**
 * Stackra file contract:
 * Purpose: `SupportRequest`, what the Requirements Center hands the support desk when a member asks for help with one
 *          requirement.
 * Boundary: type only; `SupportDesk.open` takes it. The message is the member's own words; the requirement and the
 *           scope tie the conversation to the checklist row.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("each requirement can open a support conversation tied to it").
 */
import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";

/**
 * Describes one member's request for help with one requirement, tied to its scope.
 *
 * @example
 * await desk.open({ scopeId, requirementId: "duns_number", title: "D-U-N-S number", status, message, requestedBy });
 */
export type SupportRequest = {
  /** The member's scope. */
  readonly scopeId: string;
  /** The requirement the conversation is about. */
  readonly requirementId: string;
  /** Its English title, for the staff inbox. */
  readonly title: string;
  /** Where the member stands on it now. */
  readonly status: RequirementStatus;
  /** The member's message. */
  readonly message: string;
  /** The public id of the person who asked. */
  readonly requestedBy: string;
};
