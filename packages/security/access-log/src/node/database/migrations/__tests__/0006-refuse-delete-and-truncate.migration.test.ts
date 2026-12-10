/**
 * Stackra file contract:
 * Purpose: unit tests of `RefuseDeleteAndTruncateMigration` (STA-3977 F1): both chained tables get a delete trigger
 *          that lets only the purge functions through and a truncate trigger that refuses always; each purge function
 *          is `SECURITY DEFINER` with a pinned search path and refuses a cutoff inside its floor (90 days for access
 *          records, 365 for the write audit); every grantee but the owner loses UPDATE, DELETE and TRUNCATE; and the
 *          migration has no dev rollback, since the revoked grants cannot be named back.
 * Boundary: test only; pure compilation through @stackra/database, no database. The behaviour in Postgres is covered
 *           by the package's integration suite on the box.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0159 (as amended); ADR 0212 (decisions 3 and 6, amendment of 2026-12-09);
 *                     STA-3977.
 */
import { compileMigration } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { RefuseDeleteAndTruncateMigration } from "#node/database/migrations/0006-refuse-delete-and-truncate.migration";

describe("RefuseDeleteAndTruncateMigration", () => {
  const { steps } = compileMigration(RefuseDeleteAndTruncateMigration, { schema: "access_log" });
  const sql = steps.flatMap((step) => step.sql).join("\n");

  it("refuses a delete unless a purge function set the flag, and refuses every truncate", () => {
    expect(sql).toContain("current_setting('access_log.purging', true) = 'on'");
    for (const table of ["access_log_entries", "audit_log_entries"]) {
      expect(sql).toContain(
        `create trigger "trg_${table}_refuse_delete" before delete on "access_log"."${table}" for each row`,
      );
      expect(sql).toContain(
        `create trigger "trg_${table}_refuse_truncate" before truncate on "access_log"."${table}" for each statement`,
      );
    }
  });

  it("purges only through definer functions that keep their floor", () => {
    expect(sql).toContain(
      'create function "access_log"."purge_access_log_entries"(cutoff timestamptz)',
    );
    expect(sql).toContain(
      'create function "access_log"."purge_audit_log_entries"(cutoff timestamptz)',
    );
    expect(sql).toContain("security definer set search_path = pg_catalog, pg_temp");
    expect(sql).toContain("cutoff > now() - interval '90 days'");
    expect(sql).toContain("cutoff > now() - interval '365 days'");
  });

  it("revokes update, delete and truncate from every grantee but the owner", () => {
    expect(sql).toContain("a.grantee <> c.relowner");
    expect(sql).toContain("revoke update, delete, truncate on %s from public");
  });

  it("has no dev rollback, because revoked grants cannot be named back", () => {
    // one statement without an inverse makes its step irreversible, so gen writes no .down.sql
    expect(steps.some((step) => step.inverse === false)).toBe(true);
  });
});
