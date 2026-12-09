/**
 * Stackra file contract:
 * Purpose: `RunnerIdentity`, what a `RunnerIdentities` driver answers once the vault has accepted a runner's
 *          credential: the machine identity the vault says the credential belongs to.
 * Boundary: a type only; an id, never the credential or the access token the login answered.
 * Runtime: isomorphic
 * Governing contract: ADR 0523 (amendment of 2026-12-09); STA-3856.
 */

/** The identity the vault vouched for. */
export type RunnerIdentity = {
  /** The machine identity's id, as the vault's own login answered it. */
  readonly identityId: string;
};
