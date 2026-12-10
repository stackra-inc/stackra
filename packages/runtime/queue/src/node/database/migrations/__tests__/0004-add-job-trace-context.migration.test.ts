/**
 * Stackra file contract:
 * Purpose: unit tests of `AddJobTraceContextMigration`: it adds the nullable `traceparent` (55 characters, the W3C
 *          length) and `tracestate` (512) columns to `queue.jobs`, each with its comment, in one transactional step and
 *          with no default, so the add rewrites no row (expand-only).
 * Boundary: test only; compiles the migration to SQL, so no database runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0159 (expand-only adds); ADR 0147 (amendment of 2026-12-09 (b));
 *                     STA-3951.
 */
import { compileMigration } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { AddJobTraceContextMigration } from "#node/database/migrations/0004-add-job-trace-context.migration";

describe("AddJobTraceContextMigration", () => {
  const { steps } = compileMigration(AddJobTraceContextMigration, { schema: "queue" });
  const sql = steps.flatMap((step) => step.sql);

  it("adds the two nullable trace columns with no default", () => {
    for (const column of ['"traceparent" varchar(55) null', '"tracestate" varchar(512) null'])
      expect(
        sql.some((statement) =>
          statement.startsWith(`alter table "queue"."jobs" add column ${column}`),
        ),
      ).toBe(true);
    expect(sql.join("\n")).not.toContain("default");
  });

  it("comments both columns and runs in one transaction", () => {
    for (const column of ["traceparent", "tracestate"])
      expect(
        sql.some((statement) =>
          statement.startsWith(`comment on column "queue"."jobs"."${column}"`),
        ),
      ).toBe(true);
    expect(steps.every((step) => step.transactional !== false)).toBe(true);
  });
});
