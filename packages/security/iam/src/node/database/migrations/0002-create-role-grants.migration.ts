/**
 * Stackra file contract:
 * Purpose: the second table of the iam package, `iam.role_grants`: one row per role a principal holds at one scope node,
 *          with its optional expiry and who made it, kept by the `postgres` driver of `RoleGrants` (ADR 0541 decision
 *          7.3).
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database's migration API and every
 *           name is a literal. Tenant-owned through the database package's own `rowLevelSecurity`, because
 *           @stackra/iam does not depend on @stackra/tenancy (R-59): `tenant_id` is nullable and the one permissive
 *           policy is `equalsOrUnset` on `app.tenant_id`, the same policy `t.belongsToTenant({ nullable: true })`
 *           writes, so a tenant session reads and writes only its own rows and a session with no tenant only the
 *           platform's (operator) grants, never a tenant's (fail-closed). The node's path is denormalised as `ltree`
 *           with its GiST index and narrowed by a restrictive `ancestor` policy on `app.scope_paths`, so a session
 *           granted at a branch reads and writes only the grants at or below it. One row per principal, role and node.
 *           No personal data: principals are public ids and roles are keys. No `down()`: gen derives the dev inverse.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 4, 6 and 7.3); ADR 0208 (decisions 1 and 2); ADR 0159 (as amended); ADR 0239
 *                     (2026-11-07 amendment, platform rows); ADR 0347 (decisions 1 to 3); ADR 0327 (decisions 3 and 9);
 *                     ADR 0231 (index and policy names); R-16 (every column has a comment and its nullability).
 */
import { type Blueprint, Extension, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the role grant table. */
export class CreateRoleGrantsMigration extends Migration {
  /** The extension, then the table with its indexes, its tenant policy and its scope narrowing. */
  up(schema: SchemaBuilder): void {
    schema.createExtension(Extension.Ltree);
    schema.create("role_grants", (t: Blueprint) => {
      t.hasPublicId("rgr");
      t.timestamps();
      t.string("tenant_id", 33)
        .nullable()
        .comment(
          "The owning tenant: its scope node's public id, set from the call's tenant, never from input; null for a platform (operator) grant.",
        );
      t.string("principal", 63)
        .notNull()
        .comment("The principal who holds the grant: a user, agent or service public id.");
      t.string("role", 127)
        .notNull()
        .comment(
          "The role key: a system role code, a module role's locked key or a custom role's key.",
        );
      t.scopeId()
        .notNull()
        .comment("The scope node the grant is held at; it covers every node below.");
      t.scopePath()
        .notNull()
        .comment(
          "That node's path, denormalised for the subtree policy and the inheritance reads.",
        );
      t.timestamp("expires_at")
        .nullable()
        .comment("When the grant stops counting; null for a grant without an end.");
      t.string("granted_by", 63)
        .nullable()
        .comment(
          "Who made the grant, by public id; a restricted permission never counts through a self-made grant.",
        );
      t.unique(["principal", "role", "scope_id"]);
      t.index(["tenant_id", "principal"]);
      t.rowLevelSecurity("tenant_id", { setting: "app.tenant_id", match: "equalsOrUnset" });
      t.rowLevelSecurity("scope_path", {
        setting: "app.scope_paths",
        match: "ancestor",
        restrictive: true,
      });
    });
  }
}
