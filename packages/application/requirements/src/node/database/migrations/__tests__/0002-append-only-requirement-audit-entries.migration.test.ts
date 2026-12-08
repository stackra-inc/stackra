/**
 * Stackra file contract:
 * Purpose: unit test of `AppendOnlyRequirementAuditEntriesMigration`: its compiled SQL revokes `UPDATE` on the audit
 *          table from every session of the service, so the trail is never rewritten.
 * Boundary: test only; compiles the migration with @stackra/database, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0159; STA-3735 ("with an audit trail").
 */
import { compileMigration } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { AppendOnlyRequirementAuditEntriesMigration } from "#node/database/migrations/0002-append-only-requirement-audit-entries.migration";

describe("AppendOnlyRequirementAuditEntriesMigration", () => {
  it("revokes UPDATE on the audit entries", () => {
    const compiled = compileMigration(AppendOnlyRequirementAuditEntriesMigration, {
      schema: "requirements",
    });
    const sql = JSON.stringify(compiled);
    expect(sql).toContain(
      'revoke update on \\"requirements\\".\\"requirement_audit_entries\\" from public, current_user',
    );
  });
});
