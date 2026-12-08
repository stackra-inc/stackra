/**
 * Stackra file contract:
 * Purpose: unit tests of `CreateServicePrincipalsMigration`: one transactional step that creates
 *          `identity.service_principals` with the `svc` id, the nullable tenant column under its forced policy, a
 *          subject unique across tenants, one key per tenant partition, the system access to the lookup columns and
 *          the lookup by subject that returns the id and tenant id only.
 * Boundary: test only; pure compilation through @stackra/database, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0159 (as amended); ADR 0541 (decisions 4, 6 and 7.4); ADR 0209
 *                     (decision 3); ADR 0239 (gaps A and C).
 */
import { compileMigration } from "@stackra/database";
import { BelongsToTenantMacro } from "@stackra/tenancy/node";
import { describe, expect, it } from "@stackra/testing";

import { CreateServicePrincipalsMigration } from "#node/database/migrations/0004-create-service-principals.migration";

describe("CreateServicePrincipalsMigration", () => {
  const { after, steps } = compileMigration(CreateServicePrincipalsMigration, {
    schema: "identity",
    macros: [BelongsToTenantMacro],
  });
  const sql = steps.flatMap((step) => step.sql).join("\n");

  it("is one transactional step that names no other member's migration", () => {
    expect(after).toEqual([]);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.transactional).toBe(true);
  });

  it("creates the table, a subject unique across tenants and one key per tenant", () => {
    expect(sql).toContain('create table "identity"."service_principals"');
    expect(sql).toContain('"subject" varchar(63) not null');
    expect(sql).toContain('"service_key" varchar(127) not null');
    expect(sql).toMatch(/unique[^\n]*\("subject"\)/);
    expect(sql).toContain("((coalesce(tenant_id, '-')), service_key)");
  });

  it("forces the tenant policy, NULL for a platform principal", () => {
    expect(sql).toContain('alter table "identity"."service_principals" force row level security');
    expect(sql).toContain(
      `"tenant_id" is not distinct from nullif(current_setting('app.tenant_id', true), '')`,
    );
  });

  it("looks a subject up through a definer function that returns ids only", () => {
    expect(sql).toContain("-- stackra:system-access identity.service_principals");
    expect(sql).toContain(
      'create function "identity"."service_principal_by_subject"("token_subject" varchar(63))',
    );
    expect(sql).toContain('returns table ("id" varchar(33), "tenant_id" varchar(33))');
  });
});
