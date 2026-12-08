/**
 * Stackra file contract:
 * Purpose: `tenancy.tenant_data_key_wraps`, each tenant's re-wrapped data keys (ADR 0188, amendment of 2026-12-08),
 *          with the forced tenant policy, one row per (tenant, key id, root version) and no UPDATE.
 * Boundary: a frozen snapshot of `tenancy.tenant_data_key_wrap`, never edited once on main: it imports only
 *           @stackra/database and every name is a literal. Every column states its nullability and a comment equal to
 *           the model field's docblock. `belongsToTenant` writes the tenant column, its index and the forced equality
 *           policy; `appendOnly` revokes UPDATE. No `down()`: gen derives the dev inverse; production is forward only.
 * Runtime: node
 * Governing contract: ADR 0159 (as amended: snapshots, partner macros, comments and nullability); ADR 0188 (the
 *                     amendment of 2026-12-08); ADR 0239; ADR 0231 (index and constraint names).
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the tenant data key re-wrap table. */
export class CreateTenantDataKeyWrapsMigration extends Migration {
  /** The table with its tenant policy, one wrap per (tenant, key id, root version) and no UPDATE. */
  up(schema: SchemaBuilder): void {
    schema.create("tenant_data_key_wraps", (t: Blueprint) => {
      t.hasPublicId("tdw");
      t.belongsToTenant();
      t.string("key_id", 16)
        .notNull()
        .comment(
          "The id of the data key it wraps, `k<version>`, as in `tenancy.tenant_data_keys`.",
        );
      t.string("wrapped_by", 16)
        .notNull()
        .comment("The label of the root key version that wrapped it, `r<version>`.");
      t.string("wrapped", 512)
        .notNull()
        .comment("The data key wrapped by that root version (`sk1.<root>.<nonce>.<ciphertext>`).");
      t.unique(["tenant_id", "key_id", "wrapped_by"]);
      t.appendOnly();
    });
  }
}
