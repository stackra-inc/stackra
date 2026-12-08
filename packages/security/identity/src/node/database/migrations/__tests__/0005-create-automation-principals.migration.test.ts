/**
 * Stackra file contract:
 * Purpose: unit tests of `CreateAutomationPrincipalsMigration`: one transactional step that creates
 *          `identity.automation_principals` with the `prn` id, the nullable tenant column under its forced policy, one
 *          live principal per automation per tenant partition, and no system access.
 * Boundary: test only; pure compilation through @stackra/database, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0159 (as amended); ADR 0541 (decisions 4, 6 and 7.4); ADR 0153
 *                     (decision 2); ADR 0239 (gap C).
 */
import { compileMigration } from "@stackra/database";
import { BelongsToTenantMacro } from "@stackra/tenancy/node";
import { describe, expect, it } from "@stackra/testing";

import { CreateAutomationPrincipalsMigration } from "#node/database/migrations/0005-create-automation-principals.migration";

describe("CreateAutomationPrincipalsMigration", () => {
  const { after, steps } = compileMigration(CreateAutomationPrincipalsMigration, {
    schema: "identity",
    macros: [BelongsToTenantMacro],
  });
  const sql = steps.flatMap((step) => step.sql).join("\n");

  it("is one transactional step that names no other member's migration", () => {
    expect(after).toEqual([]);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.transactional).toBe(true);
  });

  it("creates the table with one live principal per automation per tenant", () => {
    expect(sql).toContain('create table "identity"."automation_principals"');
    expect(sql).toContain('"automation_id" varchar(63) not null');
    expect(sql).toContain('"name" varchar(200) not null');
    expect(sql).toContain('"revoked_at" timestamptz');
    expect(sql).toContain("((coalesce(tenant_id, '-')), automation_id) where revoked_at is null");
  });

  it("forces the tenant policy and grants no system access", () => {
    expect(sql).toContain(
      'alter table "identity"."automation_principals" force row level security',
    );
    expect(sql).toContain(
      `"tenant_id" is not distinct from nullif(current_setting('app.tenant_id', true), '')`,
    );
    expect(sql).not.toContain("stackra:system-access");
  });
});
