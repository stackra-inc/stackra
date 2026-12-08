/**
 * Stackra file contract:
 * Purpose: `identity.api_keys`, the store of the `postgres` driver of `ApiKeyStore` (ADR 0541 decision 7.4): one row per
 *          issued API key, holding the SHA-256 of the key and never the key, whom it acts as, its scopes, origins, mode,
 *          version pin, expiry, revocation and last use; with the two system functions that read it before a tenant is
 *          known (the key's tenant is what the key proves).
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database and every name is a
 *           literal. Every column states its nullability and a comment. `belongsToTenant({ nullable: true })`
 *           (@stackra/tenancy's macro) writes the tenant column and the forced policy: a tenant session reads and
 *           writes only its own keys, a session with no tenant only the platform's (NULL) keys, never a tenant's
 *           (fail-closed). The hash is unique on its own because it is the hash of 178 random bits (ADR 0239 gap I),
 *           and a check constraint refuses any value that is not 64 lowercase hex characters, so a key's text can
 *           never be stored by mistake. The lookup by hash happens before a tenant is known, so it goes through
 *           `t.systemAccess` and two `schema.systemFunction`s (ADR 0239 gap A): `api_key_by_hash` returns the id and
 *           tenant id only, and the driver loads the row inside that tenant; `record_api_key_use` moves `last_used_at`
 *           forward and returns the same two ids. No `down()`: gen derives the dev inverse; production is forward only.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 4, 6 and 7.4); ADR 0278 (decision 3: only the hash is stored); ADR 0410
 *                     (STA-835, STA-1264); ADR 0159 (as amended: snapshots, partner macros, comments and nullability);
 *                     ADR 0239 (gaps A, C and I); ADR 0231 (index and constraint names).
 */
import { type Blueprint, Migration, type SchemaBuilder } from "@stackra/database";

/** Creates the API key table and its two system functions. */
export class CreateApiKeysMigration extends Migration {
  /** The table with its tenant policy and system access, the hash check, then the lookup and the use recorder. */
  up(schema: SchemaBuilder): void {
    schema.create("api_keys", (t: Blueprint) => {
      t.hasPublicId("key");
      t.belongsToTenant({ nullable: true });
      t.timestamps();
      t.string("key_hash", 64)
        .notNull()
        .comment(
          "SHA-256 of the full key text, 64 lowercase hex characters; never the key itself.",
        );
      t.link("principal_id")
        .notNull()
        .comment("The principal the key acts as: a machine user or a service account.");
      t.jsonb("scopes")
        .notNull()
        .default([])
        .comment("The scopes the key grants, checked after verification.");
      t.jsonb("origins")
        .notNull()
        .default([])
        .comment("The origins a publishable key works from; empty for a secret key.");
      t.enum("mode", ["test", "live"])
        .nullable()
        .comment(
          "Test or live, as the key was issued; null for a key issued before modes, refused.",
        );
      t.string("version_pin", 10)
        .nullable()
        .comment("The Stackra-Version date the key's calls default to; null for no pin.");
      t.timestamp("expires_at")
        .nullable()
        .comment("When the key stops working; null for no expiry.");
      t.timestamp("revoked_at")
        .nullable()
        .comment("When the key was revoked; null while it is live.");
      t.timestamp("last_used_at")
        .nullable()
        .comment("When the key last passed verification; null when never.");
      t.unique(["key_hash"]);
      t.systemAccess({
        select: ["id", "tenant_id", "key_hash", "last_used_at"],
        update: ["last_used_at"],
        reason: "the gateway finds a presented key by its hash before the key's tenant is known",
      });
    });
    schema.sql(
      'alter table "identity"."api_keys" add constraint "ck_api_keys_key_hash" check ("key_hash" ~ \'^[0-9a-f]{64}$\')',
      {
        inverse:
          'alter table "identity"."api_keys" drop constraint if exists "ck_api_keys_key_hash"',
      },
    );
    schema.systemFunction({
      name: "api_key_by_hash",
      args: { presented_hash: "varchar(64)" },
      returns: { id: "varchar(33)", tenant_id: "varchar(33)" },
      sql: "select k.id, k.tenant_id from identity.api_keys k where k.key_hash = presented_hash",
      reason: "the gateway finds a presented key by its hash before the key's tenant is known",
    });
    schema.systemFunction({
      name: "record_api_key_use",
      args: { key_id: "varchar(33)", used_at: "timestamptz" },
      returns: { id: "varchar(33)", tenant_id: "varchar(33)" },
      sql: [
        "update identity.api_keys k set last_used_at = used_at",
        "where k.id = key_id and (k.last_used_at is null or k.last_used_at < used_at)",
        "returning k.id, k.tenant_id",
      ].join("\n"),
      reason: "the gateway records a verified key's last use before the key's tenant is known",
    });
  }
}
