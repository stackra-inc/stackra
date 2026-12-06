/**
 * Stackra file contract:
 * Purpose: `CronTriggerTaskMissingError`, what `dispatchScheduled` reports when the plan names a task (`relay`,
 *          `workflows`) the entry handed no handler for: gen planned work the entry does not bind.
 * Boundary: reported through the bound `ErrorReporter`, never thrown: the firing's other work still runs. Kind
 *           `Internal`, not retryable, code `cron_trigger_task_missing`; the details are the expression and the task
 *           name.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0140 (envelope and kinds); ADR 0328.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * The plan names a task the entry binds no handler for.
 *
 * @example
 * reporter.report(CronTriggerTaskMissingError.create({ cron: "* * * * *", task: "relay" }));
 */
export class CronTriggerTaskMissingError extends Refusal({
  kind: ErrorKind.Internal,
  retryable: false,
}) {
  /** The expression that fired. */
  cron!: string;

  /** The task the plan names. */
  task!: string;
}
