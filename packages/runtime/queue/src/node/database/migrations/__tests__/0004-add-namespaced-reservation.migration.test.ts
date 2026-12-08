/**
 * Stackra file contract:
 * Purpose: unit tests of `AddNamespacedReservationMigration` (STA-3273, round 6): it writes `queue.reserve_job_in` and
 *          `queue.claim_dead_jobs_in`, each a system function owned by the system-access role and returning ids and
 *          owners only, each keeping to one namespace (its prefix, or bare names with no `:` for the empty one), with
 *          the fair order of `reserve_job`; it changes no table.
 * Boundary: test only; pure compilation through @stackra/database, no database. The SQL runs in the integration tier.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0239 (2026-11-07 amendment, gap A); STA-3273.
 */
import { compileMigration } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { AddNamespacedReservationMigration } from "#node/database/migrations/0004-add-namespaced-reservation.migration";

describe("AddNamespacedReservationMigration", () => {
  const { steps } = compileMigration(AddNamespacedReservationMigration, { schema: "queue" });
  const sql = steps.flatMap((step) => step.sql).join("\n");

  it("writes the two namespace-scoped system functions, owned by the system-access role", () => {
    expect(sql).toContain(
      'create function "queue"."reserve_job_in"("in_namespace" varchar(63), "due_at" timestamptz) returns table ("id" varchar(33), "tenant_id" varchar(33))',
    );
    expect(sql).toContain(
      'create function "queue"."claim_dead_jobs_in"("only_id" varchar(33), "in_namespace" varchar(63), "max_jobs" integer)',
    );
    expect(sql).toMatch(
      /alter function "queue"\."reserve_job_in"\(.*\) owner to "stackra_system_access"/,
    );
    expect(sql).toMatch(
      /alter function "queue"\."claim_dead_jobs_in"\(.*\) owner to "stackra_system_access"/,
    );
  });

  it("keeps each to one namespace: its prefix, or bare names for the empty one", () => {
    expect(
      sql.match(
        /case when in_namespace = '' then strpos\(job\.queue, ':'\) = 0 else starts_with\(job\.queue, in_namespace\) end/g,
      ),
    ).toHaveLength(2);
    expect(sql).toContain("order by job.priority desc, running.load, job.run_at, job.id");
    expect(sql).toContain("limit 1 for update of job skip locked");
  });

  it("changes no table", () => {
    expect(sql).not.toMatch(/alter table|create table|drop /);
  });
});
