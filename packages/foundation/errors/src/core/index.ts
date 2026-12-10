/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `.` entry of @stackra/errors, which has several public files, until `stackra gen`
 *          writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. `ErrorReporter` is not here: it is exported from `./contracts`
 *           only (ADR 0294 decision 15: one symbol, one entry).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision.
 */
export { SentryConfig } from "#config/sentry.config";
export { Refusal } from "#core/bases/refusal.base";
export { CoreRefusals } from "#core/constants/core-refusals.constant";
export { PROBLEM_CONTENT_TYPE } from "#core/constants/problem-content-type.constant";
export { PROBLEM_DOCS } from "#core/constants/problem-docs.constant";
export { SENTRY_CONFIG_SCHEMA as SentryConfig$ } from "#core/constants/sentry-config-schema.constant";
export { MemoryErrorReporterDriver } from "#core/drivers/memory-error-reporter.driver";
export { SentryErrorReporterDriver } from "#core/drivers/sentry-error-reporter.driver";
export { ErrorKind } from "#core/enums/error-kind.enum";
export { TransportCode } from "#core/enums/transport-code.enum";
export { BridgeRejectedError } from "#core/errors/bridge-rejected.error";
export { EntitlementRequiredError } from "#core/errors/entitlement-required.error";
export { ForbiddenError } from "#core/errors/forbidden.error";
export { IdempotencyKeyInProgressError } from "#core/errors/idempotency-key-in-progress.error";
export { IdempotencyKeyReusedError } from "#core/errors/idempotency-key-reused.error";
export { LiveReadOnlyError } from "#core/errors/live-read-only.error";
export { NotFoundError } from "#core/errors/not-found.error";
export { RateLimitedError } from "#core/errors/rate-limited.error";
export { UnauthenticatedError } from "#core/errors/unauthenticated.error";
export { WorkflowTimedOutError } from "#core/errors/workflow-timed-out.error";
export { fromProblem } from "#core/functions/from-problem.function";
export { globalErrorReporter } from "#core/functions/global-error-reporter.function";
export { isRefusal } from "#core/functions/is-refusal.function";
export { isReported } from "#core/functions/is-reported.function";
export { markReported } from "#core/functions/mark-reported.function";
export { problemOf } from "#core/functions/problem-of.function";
export { problemResponse } from "#core/functions/problem-response.function";
export { problemTable } from "#core/functions/problem-table.function";
export { reportOnce } from "#core/functions/report-once.function";
export { reportUnhandled } from "#core/functions/report-unhandled.function";
export { setGlobalErrorReporter } from "#core/functions/set-global-error-reporter.function";
export { storedRefusal } from "#core/functions/stored-refusal.function";
export { rateLimitHeaders } from "#core/functions/rate-limit-headers.function";
export { refusalFromStored } from "#core/functions/refusal-from-stored.function";
export { refusalCode } from "#core/functions/refusal-code.function";
export { SentryOptions } from "#core/schemas/sentry-options.schema";
export type { ErrorCategory } from "#core/types/error-category.type";
export type { ErrorEnvelope } from "#core/types/error-envelope.type";
export type { FieldErrors } from "#core/types/field-errors.type";
export type { ProblemContext } from "#core/types/problem-context.type";
export type { ProblemDetails } from "#core/types/problem-details.type";
export type { ProblemSource } from "#core/types/problem-source.type";
export type { StoredRefusal } from "#core/types/stored-refusal.type";
export type { RefusalClass } from "#core/types/refusal-class.type";
export type { RefusalDetails } from "#core/types/refusal-details.type";
export type { RefusalOptions } from "#core/types/refusal-options.type";
