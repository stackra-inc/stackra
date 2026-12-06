/**
 * Stackra file contract:
 * Purpose: `tenancy.issued_tokens`, the tenant tokens of the `postgres` driver of `TenantTokens` (ADR 0541, second
 *          slice), by the token's SHA-256, with the forced tenant policy, and `tenancy.find_tenant_token`, the one
 *          lookup an anonymous call makes before its tenant is known.
 * Boundary: a frozen snapshot of `tenancy.issued_token`, never edited once on main: it imports only @stackra/database
 *           and every name is a literal. Every column states its nullability and a comment equal to the model field's
 *           docblock. `belongsToTenant` writes the tenant column, its index and the forced equality policy, so a
 *           session with no tenant lists, writes and deletes no row (fail-closed). The anonymous lookup is ADR 0239's
 *           gap A: `systemAccess` grants the system-access role three columns and its select policy, and the system
 *           function answers one presented hash's tenant and purpose, never a list. A hash is unique across tenants.
 *           No `down()`: gen derives the dev inverse; production is forward only.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 4 and 6, second slice); ADR 0239 (decision 1; 2026-11-07 amendment, gap A);
 *                     ADR 0159 (as amended: snapshots, partner macros, comments and nullability); ADR 0231 (index and
 *                     constraint names); OS scheduling-calendar SPEC gap 2.
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the issued token table and its lookup. */
export class CreateIssuedTokensMigration extends Migration {
  /** The table with its tenant policy and system access, then the lookup by hash. */
  up(schema: SchemaBuilder): void {
    schema.create("issued_tokens", (t: Blueprint) => {
      t.hasPublicId("ttn");
      t.belongsToTenant();
      t.timestamps();
      t.string("token_hash", 64)
        .notNull()
        .comment("The SHA-256 of the token, lowercase hex; the token itself is never stored.");
      t.string("purpose", 63)
        .notNull()
        .comment(
          "What the token opens, a caller's code (`calendar.feed`); it resolves for this purpose only.",
        );
      t.unique(["token_hash"]);
      t.systemAccess({
        select: ["token_hash", "tenant_id", "purpose"],
        reason:
          "an anonymous link or feed finds its tenant by the token's hash before any tenant is set",
      });
    });
    schema.systemFunction({
      name: "find_tenant_token",
      args: { presented_hash: "varchar(64)" },
      returns: { tenant_id: "varchar(33)", purpose: "varchar(63)" },
      sql: [
        "select t.tenant_id, t.purpose from tenancy.issued_tokens t",
        "where t.token_hash = presented_hash limit 1",
      ].join("\n"),
      reason:
        "an anonymous call resolves one presented token to its tenant, then runs in that tenant",
    });
  }
}
