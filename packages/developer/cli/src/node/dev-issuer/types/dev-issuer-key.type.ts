/**
 * Stackra file contract:
 * Purpose: `DevIssuerKey`, one dev issuer key pair as JWKs with the same `kid`: the private half `mintDevToken` signs
 *          with (kept in the workspace's `.stackra/dev-issuer.json`) and the public half `stackra dev` hands the
 *          running services in `STACKRA_DEV_ISSUER_KEYS`.
 * Boundary: a type only. ECDSA P-256 (`ES256`), made by `createDevIssuerKey`.
 * Runtime: node
 * Copy: the CLI's own copy of `@stackra/app`'s file of the same name (STA-3917), so the CLI signs dev tokens
 *       without installing the app runtime. The app keeps the verifier; `dev-issuer.constant.test.ts` holds the two
 *       equal and checks that a token minted here passes the app's `verifyCallToken`.
 * Governing contract: ADR 0206 (decision 8, amendment of 2026-11-26: the dev issuer).
 */

/** A dev issuer key pair. */
export interface DevIssuerKey {
  /** The signing half, with its `kid`; never leaves the developer's workspace. */
  readonly privateKey: JsonWebKey & { readonly kid: string };

  /** The verifying half, with the same `kid`. */
  readonly publicKey: JsonWebKey & { readonly kid: string };
}
