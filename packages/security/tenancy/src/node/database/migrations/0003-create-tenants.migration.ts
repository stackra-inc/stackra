/**
 * Stackra file contract:
 * Purpose: `tenancy.tenants`, the tenant directory of the `postgres` driver of `TenantDirectory` (ADR 0541 decision 2):
 *          one row per tenant scope node, under row-level security on `scope_path`, with at most one operations tenant.
 * Boundary: a frozen snapshot of `tenancy.tenant`, never edited once on main: it imports only @stackra/database and
 *           every name is a literal. Every column states its nullability and a comment equal to the model field's
 *           docblock. The policy matches `scope_path` at or below the session's `app.scope_paths`
 *           (`Database.withScope`), so a session with no granted path reads and writes no row (fail-closed). The
 *           partial unique index is raw because the blueprint has no partial unique form. No `down()`: gen derives the
 *           dev inverse; production is forward only.
 * Runtime: node
 * Governing contract: ADR 0541 (decision 2); ADR 0159 (as amended: snapshots, comments and nullability); ADR 0327
 *                     (decisions 3 and 9); ADR 0231 (index and constraint names); ADR 0160 (approved extensions).
 */
import { type Blueprint, Extension, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the tenant directory table. */
export class CreateTenantsMigration extends Migration {
  /** The extension, then the table with its policy, one row per node and one operations tenant at most. */
  up(schema: SchemaBuilder): void {
    schema.createExtension(Extension.Ltree);
    schema.create("tenants", (t: Blueprint) => {
      t.hasPublicId("tnt");
      t.timestamps();
      t.scopeId()
        .notNull()
        .comment("The tenant's scope node: the id every tenant-owned row carries as `tenant_id`.");
      t.scopePath().notNull().comment("That node's path, denormalised for row-level security.");
      t.string("name", 200).notNull().comment("The tenant's display name.");
      t.boolean("is_operations")
        .notNull()
        .default(false)
        .comment(
          "Whether this is the platform's operations tenant, whose chain holds console audit entries.",
        );
      t.string("created_by", 200).notNull().comment("The operator who created the tenant.");
      t.unique(["scope_id"]);
      t.rowLevelSecurity("scope_path", { setting: "app.scope_paths", match: "ancestor" });
    });
    // shortcut: raw, because the blueprint has no partial unique index; use it once @stackra/database has one.
    schema.sql(
      'create unique index "idx_tenants_is_operations_key" on "tenancy"."tenants" ("is_operations") where "is_operations"',
      { inverse: 'drop index if exists "tenancy"."idx_tenants_is_operations_key"' },
    );
  }
}
