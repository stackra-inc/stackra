/**
 * Stackra file contract:
 * Purpose: `CannotReportOwnContentError`, the refusal of a report a member files on their own item.
 * Boundary: a refusal (`failed_precondition`); code `cannot_report_own_content`, derived from the class name; no
 *           details, so no reporter, author or item id travels with it. The text is
 *           `moderation::errors.cannot_report_own_content.message`.
 * Runtime: isomorphic
 * Governing contract: STA-3547; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by `ModerationService`.
 *
 * @example
 * throw CannotReportOwnContentError.create();
 */
export class CannotReportOwnContentError extends Refusal({
  kind: ErrorKind.FailedPrecondition,
  retryable: false,
}) {}
