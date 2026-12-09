/**
 * Stackra file contract:
 * Purpose: `IdentityEventsSpec`, the Actions v2 target `runway identity` makes for auth events (STA-3856): its name,
 *          the endpoint ZITADEL posts to, how long it waits, the event types it subscribes to, and the vault names of
 *          the signing key ZITADEL answers.
 * Boundary: a type only; names and a URL. The signing key itself goes from the IdP's answer into the vault.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3); STA-1579; STA-3856.
 */

/** One events target. */
export type IdentityEventsSpec = {
  /** The target's name on the IdP (`auth-events`). */
  readonly target: string;
  /** The https endpoint the events go to (the identity service's events route). */
  readonly endpoint: string;
  /** How long the IdP waits for the endpoint, in seconds. */
  readonly timeoutSeconds: number;
  /** The event types sent to it. */
  readonly types: readonly string[];
  /** The vault names its signing key goes under (`IDENTITY_IDP_EVENTS_SIGNING_KEY`). */
  readonly secret: readonly string[];
};
