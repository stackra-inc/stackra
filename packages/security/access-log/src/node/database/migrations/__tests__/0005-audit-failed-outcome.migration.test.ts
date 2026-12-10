/**
 * Stackra file contract:
 * Purpose: unit tests of `AuditFailedOutcomeMigration`: it replaces the audit record's outcome check with one that
 *          accepts `failed`, unvalidated, and its inverse restores the check without it (STA-3958).
 * Boundary: test only; pure compilation through @stackra/database, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0159 (as amended); ADR 0212 (as amended 9 Dec 2026 by STA-3958).
 */
import { compileMigration } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { AuditFailedOutcomeMigration } from "#node/database/migrations/0005-audit-failed-outcome.migration";

describe("AuditFailedOutcomeMigration", () => {
  const { steps } = compileMigration(AuditFailedOutcomeMigration, { schema: "access_log" });
  const sql = steps.flatMap((step) => step.sql).join("\n");
  const inverse = steps.flatMap((step) => (step.inverse === false ? [] : step.inverse)).join("\n");

  it("replaces the outcome check with ok, refused and failed, unvalidated", () => {
    expect(sql).toContain('drop constraint if exists "ck_audit_log_entries_outcome"');
    expect(sql).toMatch(/\('ok', 'refused', 'failed'\)\) not valid$/);
  });

  it("restores the check without failed as its inverse", () => {
    expect(inverse).toContain("('ok', 'refused')) not valid");
    expect(inverse).not.toContain("'failed'");
  });
});
