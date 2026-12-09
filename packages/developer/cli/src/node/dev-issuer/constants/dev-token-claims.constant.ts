/**
 * Stackra file contract:
 * Purpose: `DEV_TOKEN_CLAIMS`, the names of the provider-neutral claims `mintDevToken` writes into a dev token: the
 *          user's public id and realm, the memberships, the scope the token is issued for and the permissions held
 *          there.
 * Boundary: data only. The values are `@stackra/identity`'s `IDENTITY_CLAIMS` (the scope path is `@stackra/scope`'s
 *           `SCOPE_PATH_CLAIM`); the CLI keeps this copy so it signs dev tokens without installing the identity or
 *           app runtime (STA-3917). `dev-issuer.constant.test.ts` holds the two equal.
 * Runtime: node
 * Governing contract: ADR 0206 (decisions 2 and 3; amendment of 2026-11-26: the dev issuer); STA-3917.
 */

/** The Stackra claim names a dev token carries. */
export const DEV_TOKEN_CLAIMS = Object.freeze({
  /** The user's `usr_` public id. */
  userId: "urn:stackra:user_id",
  /** The user's realm, a `Realm` code. */
  realm: "urn:stackra:realm",
  /** The memberships: `[{ scopeId, path, name, roles }]`. */
  memberships: "urn:stackra:memberships",
  /** The `ltree` path of the scope the token was issued for. */
  scopePath: "urn:stackra:scope_path",
  /** The permission names held in that scope. */
  permissions: "urn:stackra:permissions",
} as const);
