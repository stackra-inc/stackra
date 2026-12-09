/**
 * Stackra file contract:
 * Purpose: `IdentityAppSpec`, one OIDC app as `runway identity` makes it on one ZITADEL instance (STA-3856): its
 *          member key (also its name there), its kind, the redirect and post-logout URIs of every environment the
 *          instance serves, whether it needs ZITADEL's dev mode, the device-code grant, and the vault names of its
 *          client secret and client id.
 * Boundary: a type only; `identityApplyPlan` builds it and the `IdentityProviderAdmin` drivers map it to the IdP's
 *           app settings. Names and URIs only.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (decision 8: BFF on the web, PKCE on devices); ADR 0277 (decisions 1 and 2); STA-3856.
 */

/** One app on one instance. */
export type IdentityAppSpec = {
  /** The member key, also the app's name on the IdP (`console`). */
  readonly key: string;
  /** `bff`: a confidential web client with a client secret; `native`: a PKCE client without one. */
  readonly kind: "bff" | "native";
  /** The callbacks, de-duplicated, in environment order. */
  readonly redirectUris: readonly string[];
  /** Where the IdP may return after sign-out. */
  readonly postLogoutRedirectUris: readonly string[];
  /** A BFF with an `http://` callback, which ZITADEL accepts only in dev mode; never on a production instance. */
  readonly devMode: boolean;
  /** The device-code grant (a native CLI without a browser). */
  readonly deviceCode: boolean;
  /** The vault names its client secret goes under; empty for a native app. */
  readonly secret: readonly string[];
  /** The vault names its client id goes under; empty when the block names none. */
  readonly clientId: readonly string[];
};
