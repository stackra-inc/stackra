/**
 * Stackra file contract:
 * Purpose: the fourth migration of the queue package (`queue.0004_add_namespaced_reservation`): two system functions
 *          that keep a reservation and a dead-letter claim inside one queue namespace (STA-3273, round 6). A self-hosted
 *          member's driver stores each queue name as `<namespace>:<queue>` (`QueueConfig.namespace`), and a driver
 *          with no namespace stores bare names, so in a database they share:
 *          - `queue.reserve_job_in(in_namespace, due_at)` leases the next due job of any queue whose name starts with
 *            `in_namespace` (`<member>:`), or, with an empty namespace, of any queue whose name has no `:` at all;
 *          - `queue.claim_dead_jobs_in(only_id, in_namespace, max_jobs)` claims dead letters the same way.
 *          So a worker or an operator's command that names no queue takes only its own namespace's jobs; the
 *          existing `reserve_job` and `claim_dead_jobs` (a named queue, or any queue) stay for named queues. The pick
 *          is the same fair order as `reserve_job`'s: priority, then the scope with the fewest running jobs of that
 *          queue, then the oldest due time, skipping a scope at its cap.
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database and every name is a
 *           literal. Each function is a `systemFunction`, owned by the system-access role, returning ids and owners
 *           only; the columns it reads and writes are the ones `queue.0003` gave that role. No table changes, so
 *           nothing here locks or rewrites `queue.jobs`. No `down()`: gen derives the dev inverse.
 * Runtime: node
 * Governing contract: ADR 0239 (2026-11-07 amendment, gap A: system functions); ADR 0148 (decisions 1 and 3); ADR 0159
 *                     (as amended: expand only); STA-3273.
 */
import { Migration, type SchemaBuilder } from "@stackra/database";

/** Whether `job.queue` is in `in_namespace`: its prefix, or, when empty, a bare name with no `:`. */
const IN_NAMESPACE =
  "(case when in_namespace = '' then strpos(job.queue, ':') = 0 else starts_with(job.queue, in_namespace) end)";

/** Adds the namespace-scoped reservation and dead-letter claim. */
export class AddNamespacedReservationMigration extends Migration {
  /** The two system functions. */
  up(schema: SchemaBuilder): void {
    schema.systemFunction({
      name: "reserve_job_in",
      args: { in_namespace: "varchar(63)", due_at: "timestamptz" },
      returns: { id: "varchar(33)", tenant_id: "varchar(33)" },
      sql: [
        "update queue.jobs as leased set status = 'running', attempts = leased.attempts + 1,",
        "locked_until = due_at + leased.lease::interval",
        "where leased.id = (select job.id from queue.jobs as job cross join lateral",
        "  (select count(*)::int as load from queue.jobs as other where other.queue = job.queue",
        "  and other.scope_id is not distinct from job.scope_id and other.status = 'running'",
        "  and other.locked_until > due_at) as running",
        `  where ${IN_NAMESPACE}`,
        "  and ((job.status = 'waiting' and job.run_at <= due_at)",
        "    or (job.status = 'running' and job.locked_until <= due_at))",
        "  and (job.scope_concurrency is null or running.load < job.scope_concurrency)",
        "  order by job.priority desc, running.load, job.run_at, job.id",
        "  limit 1 for update of job skip locked)",
        "returning leased.id, leased.tenant_id",
      ].join("\n"),
      reason:
        "a member's worker leases the next due job of its own namespace for every tenant fairly, then loads it in its tenant",
    });
    schema.systemFunction({
      name: "claim_dead_jobs_in",
      args: { only_id: "varchar(33)", in_namespace: "varchar(63)", max_jobs: "integer" },
      returns: { id: "varchar(33)", tenant_id: "varchar(33)" },
      sql: [
        "select job.id, job.tenant_id from queue.jobs as job",
        "where job.status = 'dead' and (only_id is null or job.id = only_id)",
        `and ${IN_NAMESPACE}`,
        "order by job.id limit max_jobs",
      ].join("\n"),
      reason:
        "the operator's queue commands claim dead letters of one namespace for every tenant, each in its tenant",
    });
  }
}
