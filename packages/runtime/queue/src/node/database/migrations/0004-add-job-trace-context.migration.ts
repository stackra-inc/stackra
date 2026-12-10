/**
 * Stackra file contract:
 * Purpose: the fourth migration of the queue package (`queue.0004_add_job_trace_context`): the trace context columns of
 *          `queue.jobs`, `traceparent` and `tracestate`, which a pushed job takes from the work that queued it and every
 *          attempt continues as a consumer span linked to that work's span (`caused_by` stays the correlation id).
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database and every name is a
 *           literal. Expand-only: both columns are nullable with no default, so the add is a catalogue change that
 *           rewrites no row and holds no long lock; a job queued before it simply has no trace to continue. No index:
 *           nothing looks a job up by its trace. No `down()`: gen derives the dev inverse.
 * Runtime: node
 * Governing contract: ADR 0159 (as amended: expand-only adds); ADR 0148 (decisions 1 and 3); ADR 0147 (amendment of
 *                     2026-12-09 (b): trace context across every async hop); R-16 (every column has a comment and its
 *                     nullability); STA-3951.
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Adds the trace context columns of a job. */
export class AddJobTraceContextMigration extends Migration {
  /** The two nullable columns. */
  up(schema: SchemaBuilder): void {
    schema.table("jobs", (t: Blueprint) => {
      t.string("traceparent", 55)
        .nullable()
        .comment("The W3C traceparent of the span that queued the job; its attempts continue it.");
      t.string("tracestate", 512)
        .nullable()
        .comment("The vendor tracestate beside the traceparent, passed on as it came.");
    });
  }
}
