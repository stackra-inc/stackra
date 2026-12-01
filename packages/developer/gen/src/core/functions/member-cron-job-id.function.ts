/**
 * Stackra file contract:
 * Purpose: `memberCronJobId(member, key)`, the Encore CronJob id of a cron action as one member of an Encore app runs
 *          it: the member key in kebab case, a hyphen, then `cronJobId(key)` (`billing` and
 *          `billing.invoice.send_reminders@1` give `billing-billing-invoice-send-reminders-1`). A CronJob id is unique
 *          across one Encore app, and two members that host the same package (each maintaining its own database, say)
 *          both run its cron actions, so the id carries the member as every other app-wide Encore name does.
 * Boundary: pure. The gen emitter, the manifest's CronJob collision check and `encoreCronJobs(member)` of
 *           @stackra/scheduler call this same function, so the three agree. Dispatch is by the locked key
 *           (`SchedulerService.fire(key)`), never by this id.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 4 and 6); ADR 0294 (decision 20: one formula per identity); ADR 0091
 *                     (amendment of 2026-11-30, rule 6); STA-2932.
 */
import { kebabCase } from "@stackra/support";

import { cronJobId } from "#core/functions/cron-job-id.function";

/**
 * The CronJob id of the cron action `key` run by `member`.
 *
 * @param member - the member key.
 * @param key - the locked action key.
 * @example
 * memberCronJobId("billing", "data_maintenance.outbox.prune@1"); // "billing-data-maintenance-outbox-prune-1"
 */
export function memberCronJobId(member: string, key: string): string {
  return `${kebabCase(member)}-${cronJobId(key)}`;
}
