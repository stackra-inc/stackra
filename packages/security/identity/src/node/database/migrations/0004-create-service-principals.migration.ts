/**
 * Stackra file contract:
 * Purpose: `identity.service_principals`, the store of the `postgres` driver of `ServicePrincipals` (ADR 0541 decision
 *          7.4): one row per service principal the OS seeds, with its ZITADEL service account's user id (the token
 *          subject) and its `<product>.<member>` key; with the system function that finds a principal by subject
 *          before a tenant is known.
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database and every name is a
 *           literal. Every column states its nullability and a comment. `belongsToTenant({ nullable: true })`
 *           (@stackra/tenancy's macro) writes the tenant column and the forced policy: a tenant session reads and
 *           writes only its own principals, a session with no tenant only the platform's (NULL) ones, never a
 *           tenant's (fail-closed). The subject is unique across tenants: one provider account is one principal.
 *           One key per tenant (the platform counted as one partition, by the expression index). An inbound token
 *           names its subject before the call has a tenant, so the lookup goes through `t.systemAccess` and
 *           `service_principal_by_subject`, which returns the id and tenant id only (ADR 0239 gap A); the driver loads
 *           the row inside that tenant. No `down()`: gen derives the dev inverse; production is forward only.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 4, 6 and 7.4); ADR 0209 (decision 3); ADR 0159 (as amended: snapshots,
 *                     partner macros, comments and nullability); ADR 0239 (gaps A, C and I); ADR 0231; STA-2558.
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the service principal table and its lookup by subject. */
export class CreateServicePrincipalsMigration extends Migration {
  /** The table with its tenant policy and system access, one key per partition, then the lookup. */
  up(schema: SchemaBuilder): void {
    schema.create("service_principals", (t: Blueprint) => {
      t.hasPublicId("svc");
      t.belongsToTenant({ nullable: true });
      t.timestamps();
      t.string("subject", 63)
        .notNull()
        .comment("The token subject: the user id of the service's own ZITADEL service account.");
      t.string("service_key", 127)
        .notNull()
        .comment("The calling service, <product>.<member>, that seeds and lookups use.");
      t.unique(["subject"]);
      t.systemAccess({
        select: ["id", "tenant_id", "subject"],
        reason: "an inbound service token names its subject before the call's tenant is known",
      });
    });
    schema.sql(
      'create unique index "uq_service_principals_tenant_service_key" on "identity"."service_principals" ' +
        "((coalesce(tenant_id, '-')), service_key)",
      { inverse: 'drop index if exists "identity"."uq_service_principals_tenant_service_key"' },
    );
    schema.systemFunction({
      name: "service_principal_by_subject",
      args: { token_subject: "varchar(63)" },
      returns: { id: "varchar(33)", tenant_id: "varchar(33)" },
      sql: "select p.id, p.tenant_id from identity.service_principals p where p.subject = token_subject",
      reason: "an inbound service token names its subject before the call's tenant is known",
    });
  }
}
