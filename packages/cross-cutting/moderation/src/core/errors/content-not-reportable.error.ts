/**
 * Stackra file contract:
 * Purpose: `ContentNotReportableError`, the refusal of a report on an item that does not exist or whose kind the host
 *          does not let members report.
 * Boundary: a refusal (`not_found`); code `content_not_reportable`, derived from the class name; no details, so no
 *           reporter, author or item id travels with it. The text is
 *           `moderation::errors.content_not_reportable.message`.
 * Runtime: isomorphic
 * Governing contract: STA-3547; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by `ModerationService`.
 *
 * @example
 * throw ContentNotReportableError.create();
 */
export class ContentNotReportableError extends Refusal({
  kind: ErrorKind.NotFound,
  retryable: false,
}) {}
