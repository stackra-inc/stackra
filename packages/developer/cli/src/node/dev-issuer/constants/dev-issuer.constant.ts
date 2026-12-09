/**
 * Stackra file contract:
 * Purpose: `DEV_ISSUER`, the fixed facts of the dev sign-in (STA-2795): the issuer and audience every dev token
 *          carries, the variable `stackra dev` puts the dev issuer's public key set in, the members of that set naming
 *          the seeded dev user and the dev scope, and the one environment that accepts it. `mintDevToken` signs with
 *          them and `verifyCallToken` checks them.
 * Boundary: data only. The issuer is under `.invalid` (RFC 2606), so no discovery document or key set is ever fetched
 *           for it and no real provider can hold it; the audience is no ZITADEL project id. Nothing here is a secret:
 *           the private key stays in the workspace's `.stackra/dev-issuer.json`.
 * Runtime: node
 * Copy: the CLI's own copy of `@stackra/app`'s file of the same name (STA-3917), so the CLI signs dev tokens
 *       without installing the app runtime. The app keeps the verifier; `dev-issuer.constant.test.ts` holds the two
 *       equal and checks that a token minted here passes the app's `verifyCallToken`.
 * Governing contract: ADR 0206 (decision 8, amendment of 2026-11-26: the dev issuer); ADR 0170 (decision 5: `dev` is
 *                     a developer machine only); STA-2829 (the dev scope).
 */
import { StackraEnvironment } from "@stackra/config";

/**
 * The dev issuer's facts.
 *
 * @example
 * const claims = await verifyBearerToken(token, { issuer: DEV_ISSUER.issuer, audience: DEV_ISSUER.audience, ... });
 */
export const DEV_ISSUER = Object.freeze({
  /** The `iss` of every dev token. */
  issuer: "https://dev-issuer.stackra.invalid",
  /** The `aud` of every dev token. */
  audience: "stackra-dev",
  /**
   * The variable holding the dev issuer's public JWK Set, set by `stackra dev` only. It is safety-critical
   * (`SAFETY_CRITICAL_VARIABLES` of @stackra/config): a runway `config` block or a values layer that sets
   * `app.bearer.devKeys` is refused, like the running environment.
   */
  keysVariable: "STACKRA_DEV_ISSUER_KEYS",
  /**
   * The JWK Set member (RFC 7517 section 5 allows more members) naming the workspace's seeded dev user, the one
   * `devSignInUser` answers so the service's boot can seed its role (STA-2810). A public `usr_` id, never a secret.
   */
  userMember: "stackra_dev_user",
  /**
   * The JWK Set member naming the workspace's dev scope, the `scp_` id `stackra dev token` acts in by default and the
   * one `devSignInScope` answers, so the service's boot can add that node under the scope root (STA-2829). A public
   * id, never a secret.
   */
  scopeMember: "stackra_dev_scope",
  /** The path `stackra dev token` names for the dev scope: its label under the scope package's default root. */
  scopePath: "platform.dev",
  /** The only running environment (`readEnvironment`) that accepts the dev issuer: a developer machine. */
  environment: StackraEnvironment.Dev,
  /** The JWS algorithm of the dev key (ECDSA P-256). */
  algorithm: "ES256",
} as const);
