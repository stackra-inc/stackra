/**
 * Stackra file contract:
 * Purpose: `CronTriggerUnplannedError`, what `dispatchScheduled` reports when a Cron Trigger fires an expression the
 *          generated plan does not list: the deployed triggers and the bundled entry disagree (a trigger left in the
 *          dashboard, or a deploy whose wrangler `triggers.crons` was rendered from other facts).
 * Boundary: reported through the bound `ErrorReporter`, never thrown: the firing does nothing and ends, so a stray
 *           trigger cannot fail every minute. Kind `Internal`, not retryable, code `cron_trigger_unplanned`; the one
 *           detail is the expression.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0140 (envelope and kinds); ADR 0328.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * A Cron Trigger fired an expression the plan does not list.
 *
 * @example
 * reporter.report(CronTriggerUnplannedError.create({ cron: "0 3 * * *" }));
 */
export class CronTriggerUnplannedError extends Refusal({
  kind: ErrorKind.Internal,
  retryable: false,
}) {
  /** The expression that fired. */
  cron!: string;
}
