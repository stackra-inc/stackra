/**
 * Stackra file contract:
 * Purpose: `tenancy.memberships` and `tenancy.invitations`, each tenant's members and invitations for the `postgres`
 *          driver of `TenantMembers` (ADR 0538 decision 3), both with the forced tenant policy.
 * Boundary: a frozen snapshot of `tenancy.membership` and `tenancy.invitation`, never edited once on main: it imports
 *           only @stackra/database and every name is a literal. Every column states its nullability and a comment
 *           equal to the model field's docblock. `belongsToTenant` writes the tenant column, its index and the forced
 *           equality policy, so a session with no tenant reads and writes no row (fail-closed). The email column holds
 *           the sealed form only, so it is text. No `down()`: gen derives the dev inverse; production is forward only.
 * Runtime: node
 * Governing contract: ADR 0538 (decision 3); ADR 0159 (as amended: snapshots, partner macros, comments and
 *                     nullability); ADR 0239; ADR 0231 (index and constraint names); ADR 0476 (sealed fields).
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the membership and invitation tables. */
export class CreateMembershipsMigration extends Migration {
  /** Each table with its tenant policy and indexes. */
  up(schema: SchemaBuilder): void {
    schema.create("memberships", (t: Blueprint) => {
      t.hasPublicId("mbr");
      t.belongsToTenant();
      t.timestamps();
      t.string("user_id", 33).notNull().comment("The user who holds the membership.");
      t.string("role", 63)
        .notNull()
        .comment("The role code, such as `admin`; its words are the host's.");
      t.enum("kind", ["internal", "external"])
        .notNull()
        .comment("`internal` for staff, `external` for an outside member on a portal role.");
      t.unique(["tenant_id", "user_id"]);
      t.index(["tenant_id", "role"]);
    });
    schema.create("invitations", (t: Blueprint) => {
      t.hasPublicId("inv");
      t.belongsToTenant();
      t.timestamps();
      t.userStamps();
      t.string("email")
        .notNull()
        .comment("Where the invitation went; personal, so it rests sealed with the tenant's key.");
      t.string("role", 63).notNull().comment("The role code the invitation grants.");
      t.enum("kind", ["internal", "external"])
        .notNull()
        .comment("`internal` for staff, `external` for an outside member.");
      t.enum("status", ["pending", "accepted", "revoked"])
        .notNull()
        .default("pending")
        .comment("Where the invitation stands; a pending one past its expiry reads as expired.");
      t.timestamp("expires_at").notNull().comment("When it stops working.");
      t.index(["tenant_id", "status"]);
    });
  }
}
