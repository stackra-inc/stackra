/**
 * Stackra file contract:
 * Purpose: `IdentityClaimsSpec`, the Actions v2 target `runway identity apply` makes for the claims action (STA-4010):
 *          its name, the endpoint ZITADEL calls before it answers userinfo and issues an access token (the identity
 *          service's claims route), how long it waits, the function executions that call it (`preuserinfo`,
 *          `preaccesstoken`), and the vault names of the HMAC-SHA-256 key ZITADEL signs each call with
 *          (`ZITADEL-Signature`), which it answers once, when it makes the target.
 * Boundary: a type only; names and a URL. The signing key goes from the IdP's answer straight into the vault. The
 *           target is a `call` (`IdentityTargetKind.Call`): a failed claims call fails the token. Name, functions and
 *           shape are those of `@stackra/identity`'s `installClaimsAction`, so either may install it.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (decisions 2 and 3; amendment of 2026-12-09); ADR 0173; STA-4010.
 */

/** One claims target. */
export type IdentityClaimsSpec = {
  /** The target's name on the IdP (`stackra-claims`). */
  readonly target: string;
  /** The https endpoint ZITADEL calls (the identity service's `/identity/claims` route, through the API host). */
  readonly endpoint: string;
  /** How long the IdP waits for the endpoint, in seconds. */
  readonly timeoutSeconds: number;
  /** The functions whose execution calls the target (`preuserinfo`, `preaccesstoken`). */
  readonly functions: readonly string[];
  /** The vault names its signing key goes under (`ZITADEL_CLAIMS_SIGNING_KEY`). */
  readonly secret: readonly string[];
};
