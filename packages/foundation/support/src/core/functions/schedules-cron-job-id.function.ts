/**
 * Stackra file contract:
 * Purpose: `schedulesCronJobId(member)`, the Encore CronJob id of a service's stored schedules' minute tick: the member
 *          key in kebab case, then `-scheduler-schedules` (`loyalty_kit` is `loyalty-kit-scheduler-schedules`). A
 *          CronJob id is unique across one Encore app, so every service of an app with several members (ADR 0091,
 *          amendment of 2026-11-30) needs its own, as its queue topics already have (`<member>-queue-<name>`).
 * Boundary: pure. The gen emitter, the manifest's CronJob collision check and `encoreCronJobs(member)` of
 *           @stackra/scheduler call this same function, so the three agree.
 *           It lives in @stackra/support (moved from @stackra/gen) so @stackra/scheduler reads it at run time without
 *           bringing gen into a service image (STA-3273); gen re-exports it.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 4 and 6); ADR 0294 (decision 20: one formula per identity); ADR 0091
 *                     (amendment of 2026-11-30); STA-2932.
 */
import { kebabCase } from "#core/functions/kebab-case.function";

/**
 * The CronJob id of the stored schedules' minute tick of `member`.
 *
 * @param member - the member key.
 * @example
 * schedulesCronJobId("loyalty_kit"); // "loyalty-kit-scheduler-schedules"
 */
export function schedulesCronJobId(member: string): string {
  return `${kebabCase(member)}-scheduler-schedules`;
}
