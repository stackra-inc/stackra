/**
 * Stackra file contract:
 * Purpose: unit tests of `CreateApiKeysMigration`: one transactional step that creates `identity.api_keys` with the
 *          `key` id, the nullable tenant column under its forced policy (a platform key is NULL), the unique hash with
 *          its check that refuses anything but 64 lowercase hex characters, the system access to the lookup columns,
 *          and the two system functions that return the id and tenant id only.
 * Boundary: test only; pure compilation through @stackra/database, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0159 (as amended); ADR 0541 (decisions 4, 6 and 7.4); ADR 0278
 *                     (decision 3); ADR 0239 (gaps A, C and I).
 */
import { compileMigration } from "@stackra/database";
import { BelongsToTenantMacro } from "@stackra/tenancy/node";
import { describe, expect, it } from "@stackra/testing";

import { CreateApiKeysMigration } from "#node/database/migrations/0003-create-api-keys.migration";

describe("CreateApiKeysMigration", () => {
  const { after, steps } = compileMigration(CreateApiKeysMigration, {
    schema: "identity",
    macros: [BelongsToTenantMacro],
  });
  const sql = steps.flatMap((step) => step.sql).join("\n");

  it("is one transactional step that names no other member's migration", () => {
    expect(after).toEqual([]);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.transactional).toBe(true);
  });

  it("creates the table with the hash, never a key column", () => {
    expect(sql).toContain('create table "identity"."api_keys"');
    expect(sql).toContain('"id" varchar(33) not null');
    expect(sql).toContain('"key_hash" varchar(64) not null');
    expect(sql).toContain('"principal_id" varchar(33) not null');
    expect(sql).toContain("\"scopes\" jsonb default '[]'::jsonb not null");
    expect(sql).toContain('"last_used_at" timestamptz');
    expect(sql).not.toMatch(/"(key|secret|plain_key|key_text)" /);
  });

  it("keeps the hash unique and refuses any value that is not a SHA-256", () => {
    expect(sql).toMatch(/unique[^\n]*\("key_hash"\)/);
    expect(sql).toContain(
      'add constraint "ck_api_keys_key_hash" check ("key_hash" ~ \'^[0-9a-f]{64}$\')',
    );
  });

  it("forces the tenant policy, NULL for a platform key", () => {
    expect(sql).toContain('"tenant_id" varchar(33)');
    expect(sql).toContain('alter table "identity"."api_keys" force row level security');
    expect(sql).toContain(
      `"tenant_id" is not distinct from nullif(current_setting('app.tenant_id', true), '')`,
    );
  });

  it("gives the system role the lookup columns and the two definer functions", () => {
    expect(sql).toContain("-- stackra:system-access identity.api_keys");
    expect(sql).toContain(
      'create function "identity"."api_key_by_hash"("presented_hash" varchar(64))',
    );
    expect(sql).toContain(
      'create function "identity"."record_api_key_use"("key_id" varchar(33), "used_at" timestamptz)',
    );
    expect(sql).toContain('returns table ("id" varchar(33), "tenant_id" varchar(33))');
    expect(sql).toContain("security definer set search_path = pg_catalog, pg_temp");
    expect(sql).toContain(
      'revoke all on function "identity"."api_key_by_hash"(varchar(64)) from public',
    );
  });
});
