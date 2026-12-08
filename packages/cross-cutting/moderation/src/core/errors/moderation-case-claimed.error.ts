/**
 * Stackra file contract:
 * Purpose: `ModerationCaseClaimedError`, the refusal when another staff member is working on the case (their claim has
 *          not lapsed).
 * Boundary: a refusal (`conflict`); code `moderation_case_claimed`, derived from the class name; no details, so no
 *           reporter, author or item id travels with it. The text is
 *           `moderation::errors.moderation_case_claimed.message`. The claim lapses after
 *           `ModerationSettings.claimMinutes`.
 * Runtime: isomorphic
 * Governing contract: STA-3547; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by `ModerationService`.
 *
 * @example
 * throw ModerationCaseClaimedError.create();
 */
export class ModerationCaseClaimedError extends Refusal({
  kind: ErrorKind.Conflict,
  retryable: false,
}) {}
