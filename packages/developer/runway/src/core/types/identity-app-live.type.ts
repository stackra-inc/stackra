/**
 * Stackra file contract:
 * Purpose: `IdentityAppLive`, an OIDC app as the IdP holds it (STA-3856): its id, its client id and the URIs it holds,
 *          so `applyIdentity` can tell whether an existing app needs its URIs brought in line.
 * Boundary: a type only; ids and URIs, never the client secret (the IdP answers that only when it makes one).
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (decision 8); STA-3856.
 */

/** One existing app. */
export type IdentityAppLive = {
  /** The IdP's app id. */
  readonly id: string;
  /** The OIDC client id; public. */
  readonly clientId: string;
  /** Its redirect URIs. */
  readonly redirectUris: readonly string[];
  /** Its post-logout redirect URIs. */
  readonly postLogoutRedirectUris: readonly string[];
};
