/**
 * Stackra file contract:
 * Purpose: unit tests of `CreateSuppressionsMigration`: one transactional step that needs no other member's
 *          migration, the table with the channel, the address hash, the reason and the time (no address column), the
 *          owner column filled from `app.tenant_id` under the platform-form policies, and the one-entry-per-owner
 *          unique index with NULLs not distinct.
 * Boundary: test only; compiles the migration, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0159; ADR 0239 (gap C); ADR 0134; STA-3543.
 */
import { compileMigration } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { CreateSuppressionsMigration } from "#node/database/migrations/0001-create-suppressions.migration";

describe("CreateSuppressionsMigration", () => {
  const { after, steps } = compileMigration(CreateSuppressionsMigration, {
    schema: "notifications",
    createsSchema: true,
  });
  const [step] = steps;
  const sql = (step?.sql ?? []).join("\n");

  it("is one transactional step that needs no other member's migration", () => {
    expect(after).toEqual([]);
    expect(steps).toHaveLength(1);
    expect(step?.transactional).toBe(true);
  });

  it("creates the table with the hash and never the address", () => {
    expect(sql).toContain('create table "notifications"."suppressions"');
    expect(sql).toContain('"channel" varchar(16) not null');
    expect(sql).toContain('"address_hash" varchar(64) not null');
    expect(sql).toContain('"reason" varchar(16) not null');
    expect(sql).toContain('"suppressed_at" timestamptz not null');
    expect(sql).not.toMatch(/"address" /);
  });

  it("owns each row by the call's tenant in the platform form, one entry per owner", () => {
    expect(sql).toContain(
      `"tenant_id" varchar(33) default nullif(current_setting('app.tenant_id', true), '')::varchar(33) null`,
    );
    expect(sql).toContain('alter table "notifications"."suppressions" force row level security');
    expect(sql).toContain('create policy "pol_suppressions_tenant_id"');
    expect(sql).toContain('("tenant_id", "channel", "address_hash") nulls not distinct');
  });
});
