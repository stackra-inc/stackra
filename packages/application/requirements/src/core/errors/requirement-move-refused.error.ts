/**
 * Stackra file contract:
 * Purpose: `RequirementMoveRefusedError`, the refusal of a status change the requirement's state does not allow: a
 *          move `canMoveTo` refuses, completing an attested requirement with no answer, or completing an automatic one
 *          whose last check did not pass.
 * Boundary: a refusal (409); it carries the requirement, the statuses and a reason code the UI maps to a message.
 * Runtime: isomorphic
 * Governing contract: STA-3735.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Reasons: `move_not_allowed`, `answer_missing`, `check_not_passed`, `not_attested`, `not_automatic`.
 *
 * @example
 * throw RequirementMoveRefusedError.create({ requirementId, from, to, reason: "answer_missing" });
 */
export class RequirementMoveRefusedError extends Refusal({
  kind: ErrorKind.Conflict,
  retryable: false,
}) {
  /** The catalogue id of the requirement the move was asked for. */
  requirementId!: string;

  /** The status the requirement has now. */
  from!: string;

  /** The status the caller asked for. */
  to!: string;

  /** The reason code the move is refused with. */
  reason!: string;
}
