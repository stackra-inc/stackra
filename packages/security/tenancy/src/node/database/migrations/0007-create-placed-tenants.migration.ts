/**
 * Stackra file contract:
 * Purpose: `tenancy.placed_tenants`, the placement map of the `postgres` driver of `TenantPlacement` (ADR 0541, second
 *          slice): one row per placed tenant, its region and cell, under row-level security on `scope_path`.
 * Boundary: a frozen snapshot of `tenancy.placed_tenant`, never edited once on main: it imports only @stackra/database
 *           and every name is a literal. Every column states its nullability and a comment equal to the model field's
 *           docblock. A platform table read in the call's scope session (the region guard, the connection resolver),
 *           so its policy matches `scope_path` at or below the session's `app.scope_paths`, as `tenancy.tenants`
 *           does: a session with no granted path reads and writes no row (fail-closed). No `down()`: gen derives the
 *           dev inverse; production is forward only.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 2, 4 and 6, second slice); ADR 0353 (decisions 1 and 2); ADR 0172 (decision
 *                     3); ADR 0159 (as amended: snapshots, comments and nullability); ADR 0231 (index and constraint
 *                     names); ADR 0160 (approved extensions).
 */
import { type Blueprint, Extension, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the placement table. */
export class CreatePlacedTenantsMigration extends Migration {
  /** The extension, then the table with its path policy and one placement per tenant. */
  up(schema: SchemaBuilder): void {
    schema.createExtension(Extension.Ltree);
    schema.create("placed_tenants", (t: Blueprint) => {
      t.hasPublicId("tpm");
      t.timestamps();
      t.scopeId()
        .notNull()
        .comment("The tenant's scope node: the tenant id the placement answers for.");
      t.scopePath().notNull().comment("That node's path, denormalised for row-level security.");
      t.string("region", 32)
        .notNull()
        .comment("The runway region key the tenant was placed in at sign-up (`eu`, `me`); fixed.");
      t.string("cell", 63)
        .notNull()
        .comment("The cell, a connection-set name; `primary` until cells exist.");
      t.unique(["scope_id"]);
      t.rowLevelSecurity("scope_path", { setting: "app.scope_paths", match: "ancestor" });
    });
  }
}
