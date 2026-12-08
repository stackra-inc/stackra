/**
 * Stackra file contract:
 * Purpose: unit tests of `CreateRoleGrantsMigration`: one transactional step that creates the `ltree` extension and
 *          `iam.role_grants` with the `rgr` key, the nullable tenant, the principal, role, scope node and path, expiry
 *          and grantor; one row per principal, role and node; ENABLE and FORCE row security with the tenant's
 *          `equalsOrUnset` policy on `app.tenant_id` as the one permissive policy and the restrictive subtree policy on
 *          `app.scope_paths`.
 * Boundary: test only; pure compilation through @stackra/database, no database. The policies' behaviour on real
 *           Postgres is `role-grants-isolation.int.test.ts`'s.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decisions 4, 6 and 7.3); ADR 0239; ADR 0347; ADR 0159 (as amended).
 */
import { compileMigration } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { CreateRoleGrantsMigration } from "#node/database/migrations/0002-create-role-grants.migration";

describe("CreateRoleGrantsMigration", () => {
  const { after, steps } = compileMigration(CreateRoleGrantsMigration, { schema: "iam" });
  const [step] = steps;
  const sql = (step?.sql ?? []).join("\n");

  it("is one transactional step that needs no other member's migration", () => {
    expect(after).toEqual([]);
    expect(steps).toHaveLength(1);
    expect(step?.transactional).toBe(true);
  });

  it("creates the extension and the table with every column and its nullability", () => {
    expect(sql).toContain("ltree");
    expect(sql).toContain('create table "iam"."role_grants"');
    expect(sql).toContain('"id" varchar(33) not null');
    expect(sql).toContain('"tenant_id" varchar(33) null');
    expect(sql).toContain('"principal" varchar(63) not null');
    expect(sql).toContain('"role" varchar(127) not null');
    expect(sql).toContain('"scope_id" varchar(33) not null');
    expect(sql).toContain('"scope_path" ltree not null');
    expect(sql).toContain('"expires_at" timestamptz null');
    expect(sql).toContain('"granted_by" varchar(63) null');
  });

  it("keeps one row per principal, role and node, and indexes the tenant's principals and the path", () => {
    expect(sql).toContain('create unique index "idx_role_grants_principal_role_scope_id"');
    expect(sql).toContain('create index "idx_role_grants_tenant_id_principal"');
    expect(sql).toContain('using gist ("scope_path")');
  });

  it("forces row security with the tenant-or-platform policy as the one permissive policy", () => {
    const own = `"tenant_id" is not distinct from nullif(current_setting('app.tenant_id', true), '')::varchar(33)`;
    expect(sql).toContain('alter table "iam"."role_grants" enable row level security');
    expect(sql).toContain('alter table "iam"."role_grants" force row level security');
    expect(sql).toContain(
      `create policy "pol_role_grants_tenant_id" on "iam"."role_grants" using (${own}) with check (${own})`,
    );
  });

  it("narrows to the session's granted subtree with a restrictive path policy", () => {
    expect(sql).toContain(
      `create policy "pol_role_grants_scope_path" on "iam"."role_grants" as restrictive using (nullif(current_setting('app.scope_paths', true), '') is null or `,
    );
    expect(sql.match(/create policy/g)).toHaveLength(2);
  });

  it("comments every column", () => {
    expect(sql).toContain("null for a platform (operator) grant.");
    expect(sql).toContain("it covers every node below.");
  });
});
