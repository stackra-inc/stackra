/**
 * Stackra file contract:
 * Purpose: `IdentityTargetSpec`, one Actions v2 target as the `IdentityProviderAdmin` port makes or updates it
 *          (STA-3856, STA-4010): its name, the https endpoint the identity provider calls, how long it waits, and how
 *          it calls it (`IdentityTargetKind`: a `webhook` that cannot hold up the flow, or a `call` that fails it).
 * Boundary: a type only; a name, a URL, a number and a kind. `applyIdentity` builds it from the plan's auth-events
 *           target (a webhook) and claims target (a call); the vault names of the signing key stay in the plan, since
 *           the port never sees where a secret goes.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (amendment of 2026-12-09); ADR 0212 (decision 3); STA-3856; STA-4010.
 */
import type { IdentityTargetKind } from "#core/enums/identity-target-kind.enum";

/** One target. */
export type IdentityTargetSpec = {
  /** The target's name on the IdP (`auth-events`, `stackra-claims`). */
  readonly target: string;
  /** The https endpoint the IdP calls. */
  readonly endpoint: string;
  /** How long the IdP waits for the endpoint, in seconds. */
  readonly timeoutSeconds: number;
  /** How the IdP calls it: a `webhook` (fire and forget) or a `call` (its failure fails the flow). */
  readonly kind: IdentityTargetKind;
};
