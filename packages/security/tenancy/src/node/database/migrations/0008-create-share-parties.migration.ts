/**
 * Stackra file contract:
 * Purpose: `tenancy.share_parties`, the cross-tenant shares of the `postgres` driver of `TenantShares` (ADR 0541,
 *          second slice): one copy of each share per party, each with the forced tenant policy of its own tenant.
 * Boundary: a frozen snapshot of `tenancy.share_party`, never edited once on main: it imports only @stackra/database
 *           and every name is a literal. Every column states its nullability and a comment equal to the model field's
 *           docblock. `belongsToTenant` writes the tenant column, its index and the forced equality policy, so a
 *           session with no tenant reads and writes no row (fail-closed), and a tenant that is not a party sees
 *           neither copy. The tenant columns are public-id links (indexed, no foreign key: the nodes are
 *           @stackra/scope's). The check keeps every copy with one of the share's two parties; it is raw because the
 *           blueprint has no check form. No `down()`: gen derives the dev inverse; production is forward only.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 3, 4 and 6, second slice); ADR 0343 (decisions 1 and 7); ADR 0239; ADR 0159
 *                     (as amended: snapshots, partner macros, comments and nullability); ADR 0231 (index and
 *                     constraint names).
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the share party table. */
export class CreateSharePartiesMigration extends Migration {
  /** The table with its tenant policy, one copy per (tenant, share), then the party check. */
  up(schema: SchemaBuilder): void {
    schema.create("share_parties", (t: Blueprint) => {
      t.hasPublicId("tsr");
      t.belongsToTenant();
      t.timestamps();
      t.string("share_id", 33)
        .notNull()
        .comment("The share's public id (`shr_…`), the same in both parties' copies.");
      t.link("proposer")
        .notNull()
        .comment("The tenant that proposed the share and whose record is shared.");
      t.link("receiver").notNull().comment("The tenant asked to accept the share.");
      t.jsonb("source").notNull().comment("The proposer's record: its kind and public id.");
      t.jsonb("target")
        .nullable()
        .comment("The receiver's record the share joins, once it accepted.");
      t.jsonb("items")
        .notNull()
        .comment("Item kind to its terms; a kind not listed never travels.");
      t.boolean("cross_region")
        .notNull()
        .comment(
          "Whether the tenants are in different regions or deployments: no event feed, only released items.",
        );
      t.enum("status", ["proposed", "active", "declined", "revoked"])
        .notNull()
        .comment("Where the share stands.");
      t.timestamp("proposed_at").notNull().comment("When the share was proposed.");
      t.timestamp("changed_at")
        .notNull()
        .comment("When the share was accepted, declined or revoked last.");
      t.link("revoked_by").nullable().comment("The tenant that revoked the share, once revoked.");
      t.unique(["tenant_id", "share_id"]);
    });
    // shortcut: raw, because the blueprint has no check constraint; use it once @stackra/database has one.
    schema.sql(
      'alter table "tenancy"."share_parties" add constraint "ck_share_parties_party" check ' +
        '("tenant_id" in ("proposer", "receiver") and "proposer" <> "receiver")',
      {
        inverse:
          'alter table "tenancy"."share_parties" drop constraint if exists "ck_share_parties_party"',
      },
    );
  }
}
