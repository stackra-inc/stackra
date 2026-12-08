/**
 * Stackra file contract:
 * Purpose: `ModerationCaseNotFoundError`, the refusal when staff act on an item that has no case in the queue.
 * Boundary: a refusal (`not_found`); code `moderation_case_not_found`, derived from the class name; no details, so no
 *           reporter, author or item id travels with it. The text is
 *           `moderation::errors.moderation_case_not_found.message`.
 * Runtime: isomorphic
 * Governing contract: STA-3547; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by `ModerationService`.
 *
 * @example
 * throw ModerationCaseNotFoundError.create();
 */
export class ModerationCaseNotFoundError extends Refusal({
  kind: ErrorKind.NotFound,
  retryable: false,
}) {}
