/**
 * Stackra file contract:
 * Purpose: `RUNWAY_RUNNER_PROOF`, the fixed facts of a runner proof besides a GitHub job's (ADR 0523 amendment of
 *          2026-12-09): the variable that names the runner a run claims to be on, the vault's Universal Auth login
 *          and token revocation paths, and the permission bits a credential file may not have.
 * Boundary: a frozen record of names, paths and a mask; no secret.
 * Runtime: node
 * Governing contract: ADR 0523 (amendment of 2026-12-09); STA-3856.
 */

/** The runner variable, the vault paths and the credential file rule. */
export const RUNWAY_RUNNER_PROOF = Object.freeze({
  /** The variable that names the runner (`STACKRA_RUNNER=build-box`); a key of `providers.runners`. */
  variable: "STACKRA_RUNNER",
  /** Infisical's Universal Auth login: a client id and secret in, a short-lived access token out. */
  loginPath: "/api/v1/auth/universal-auth/login",
  /** Infisical's access-token revocation; the proof revokes the token it minted as soon as it has read it. */
  revokePath: "/api/v1/auth/token/revoke",
  /** Group and other permission bits: a credential file with any of them set is refused (0600 or 0400 only). */
  forbiddenModeBits: 0o077,
  /** How long one vault call may take before the proof gives up, in milliseconds. */
  timeoutMs: 30_000,
});
