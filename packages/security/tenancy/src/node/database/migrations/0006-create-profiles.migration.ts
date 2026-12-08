/**
 * Stackra file contract:
 * Purpose: `tenancy.profiles`, each tenant's profile for the `postgres` driver of `TenantProfile` (ADR 0541, second
 *          slice): one row per tenant, with the forced tenant policy.
 * Boundary: a frozen snapshot of `tenancy.profile`, never edited once on main: it imports only @stackra/database and
 *           every name is a literal. Every column states its nullability and a comment equal to the model field's
 *           docblock. `belongsToTenant` writes the tenant column, its index and the forced equality policy, so a
 *           session with no tenant reads and writes no row (fail-closed). No `down()`: gen derives the dev inverse;
 *           production is forward only.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 3, 4 and 6, second slice); ADR 0159 (as amended: snapshots, partner
 *                     macros, comments and nullability); ADR 0239; ADR 0231 (index and constraint names).
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the tenant profile table. */
export class CreateProfilesMigration extends Migration {
  /** The table with its tenant policy and one profile per tenant. */
  up(schema: SchemaBuilder): void {
    schema.create("profiles", (t: Blueprint) => {
      t.hasPublicId("tpf");
      t.belongsToTenant();
      t.timestamps();
      t.string("handle", 63).notNull().comment("The tenant's handle, fixed at sign-up.");
      t.string("name", 200).notNull().comment("The name people see.");
      t.string("legal_name", 200)
        .nullable()
        .comment("The registered name, when it differs or is known.");
      t.string("logo_light", 2048)
        .nullable()
        .comment("The logo for the light colour scheme, as an image URL.");
      t.string("logo_dark", 2048)
        .nullable()
        .comment("The logo for the dark colour scheme, as an image URL.");
      t.string("market", 63)
        .notNull()
        .comment("The market the tenant is placed in, fixed at sign-up.");
      t.string("default_locale", 35)
        .notNull()
        .comment("The BCP 47 locale the tenant's people start in, such as `ar-SA`.");
      t.string("time_zone", 63).notNull().comment("The IANA time zone, such as `Asia/Riyadh`.");
      t.unique(["tenant_id"]);
    });
  }
}
