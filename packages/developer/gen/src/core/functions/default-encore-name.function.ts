/**
 * Stackra file contract:
 * Purpose: `defaultEncoreName`, the one formula of each derived Encore name of a service (ADR 0294 decision 20): the
 *          service is the member key; the database its snake_case key; an integration event's topic
 *          `<member>-event-<wire>` and a queue's topic and worker subscription `<member>-queue-<queue>`; a consumed
 *          event's subscription `<member>-<wire>` and the relay's `<member>-relay`; a cron action's CronJob
 *          `<member>-<cronJobId>` (`memberCronJobId`) and the stored schedules' tick `<member>-scheduler-schedules`
 *          (`schedulesCronJobId`), since a CronJob id is unique across an Encore app of several members (STA-2932);
 *          a bucket `<member>-<module>-<name>`; the cache cluster `<member>-cache` and a keyspace
 *          `<member>/<subject>/:key` (`shop/cache-entries/:key`); a secret its `@Secret` name. Every other part is
 *          kebab-case.
 * Boundary: pure. The derived name only: `encoreNameOf` returns a locked or adopted one first, and the emitters call
 *           that, never this, so a name is spelt in one place.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 20: one formula per identity); ADR 0148 (decisions 3, 4 and 6); ADR 0238
 *                     (decision 1: one database per service); STA-2932; STA-2933; STA-2935.
 */
import { kebabCase, snakeCase } from "@stackra/support";

import { memberCronJobId } from "#core/functions/member-cron-job-id.function";
import { schedulesCronJobId } from "#core/functions/schedules-cron-job-id.function";

/** The prefix of a relay subscription's subject: `relay orders.order.paid.v1`. */
const RELAY = "relay ";

/** The prefix of a queue's subject: `queue.default`. */
const QUEUE = "queue.";

/** The subject of the stored schedules' minute tick, as `cronJobsOf` records it. */
const SCHEDULES = "scheduler-schedules";

/** The kebab-case words of a wire name or key: `orders.order.paid.v1` → `orders-order-paid-v1`. */
function words(value: string): string {
  return kebabCase(value.replaceAll(/[^A-Za-z0-9]+/g, "_"));
}

/**
 * The derived Encore name of one resource of a service.
 *
 * @param kind - `service`, `database`, `topic`, `subscription`, `cron`, `cluster`, `keyspace`, `bucket` or `secret`.
 * @param member - the member key.
 * @param subject - what it is the resource of (`service`, `database`, a wire name, `relay <wire>`, `queue.<name>`, a
 *                  locked action key, a bucket key).
 * @throws RangeError for a kind gen writes no resource of.
 * @example
 * defaultEncoreName("topic", "orders", "orders.order.paid.v1"); // "orders-event-orders-order-paid-v1"
 * defaultEncoreName("database", "front_desk", "database"); // "front_desk"
 */
export function defaultEncoreName(kind: string, member: string, subject: string): string {
  const prefix = kebabCase(member);
  switch (kind) {
    case "service": {
      return member;
    }
    case "database": {
      return snakeCase(member);
    }
    case "topic": {
      return subject.startsWith(QUEUE)
        ? `${prefix}-queue-${words(subject.slice(QUEUE.length))}`
        : `${prefix}-event-${words(subject)}`;
    }
    case "subscription": {
      if (subject.startsWith(RELAY)) return `${prefix}-relay`;
      return subject.startsWith(QUEUE)
        ? `${prefix}-queue-${words(subject.slice(QUEUE.length))}`
        : `${prefix}-${words(subject)}`;
    }
    case "cron": {
      return subject === SCHEDULES ? schedulesCronJobId(member) : memberCronJobId(member, subject);
    }
    case "bucket": {
      return `${prefix}-${words(subject)}`;
    }
    case "cluster": {
      return `${prefix}-cache`;
    }
    case "keyspace": {
      return `${prefix}/${words(subject)}/:key`;
    }
    case "secret": {
      return subject;
    }
    default: {
      throw new RangeError(
        `defaultEncoreName: gen writes no service-runtime resource of kind "${kind}"`,
      );
    }
  }
}
