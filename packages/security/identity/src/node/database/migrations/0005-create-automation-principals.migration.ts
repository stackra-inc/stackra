/**
 * Stackra file contract:
 * Purpose: `identity.automation_principals`, the store of the `postgres` driver of `AutomationPrincipals` (ADR 0541
 *          decision 7.4): one row per principal an automation runs as, live until it is revoked.
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database and every name is a
 *           literal. Every column states its nullability and a comment. `belongsToTenant({ nullable: true })`
 *           (@stackra/tenancy's macro) writes the tenant column and the forced policy: a tenant session reads and
 *           writes only its own principals, a session with no tenant only the platform's (NULL) ones, never a
 *           tenant's (fail-closed). One live principal per automation per tenant (the platform counted as one
 *           partition), by a partial expression index, so a second publish keeps the first principal and two at once
 *           cannot mint two. Revoked rows stay for the audit. Minting and revoking run inside a tenant's call, so no
 *           system access. No `down()`: gen derives the dev inverse; production is forward only.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 4, 6 and 7.4); ADR 0153 (decision 2); ADR 0159 (as amended: snapshots,
 *                     partner macros, comments and nullability); ADR 0239 (gap C); ADR 0231; STA-1264.
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the automation principal table. */
export class CreateAutomationPrincipalsMigration extends Migration {
  /** The table with its tenant policy, then one live principal per automation per partition. */
  up(schema: SchemaBuilder): void {
    schema.create("automation_principals", (t: Blueprint) => {
      t.hasPublicId("prn");
      t.belongsToTenant({ nullable: true });
      t.timestamps();
      t.string("automation_id", 63)
        .notNull()
        .comment(
          "The automation the principal runs; one live principal per automation and tenant.",
        );
      t.string("name", 200)
        .notNull()
        .comment("The automation's name, shown where the principal is listed.");
      t.timestamp("revoked_at")
        .nullable()
        .comment("When the principal was revoked; null while it is live.");
    });
    schema.sql(
      'create unique index "uq_automation_principals_live" on "identity"."automation_principals" ' +
        "((coalesce(tenant_id, '-')), automation_id) where revoked_at is null",
      { inverse: 'drop index if exists "identity"."uq_automation_principals_live"' },
    );
  }
}
