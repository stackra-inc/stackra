/**
 * Stackra file contract:
 * Purpose: `ZITADEL_CLAIMS_ACTION`, the shape of the ZITADEL Actions v2 target the claims action runs on: its name
 *          (`stackra-claims`, by which an install finds its own target), its default timeout, that it is a call that
 *          fails the token when the endpoint fails (`restCall`, `interruptOnError: true`), and the function executions
 *          that call it (`preuserinfo`, `preaccesstoken`). `ZitadelIdpAdminDriver.installClaimsAction` installs it at
 *          run time; `runway identity apply` (`@stackra/runway`, STA-4010) installs the same target from the root
 *          runway and writes the signing key ZITADEL answers into the vault.
 * Boundary: data only; frozen; imports nothing, so `@stackra/runway`'s test can load this file and pin its own copy
 *           (`IDENTITY_BOOTSTRAP_SETTINGS.claimsTarget`, `claimsTimeoutSeconds`, `claimsFunctions`) equal to it without
 *           a package dependency. A change here is a change there, or the two installs would fight over one target.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (decisions 2 and 3: the claims action; amendment of 2026-12-09: Runway installs the
 *                     claims target); STA-2104; STA-4010.
 */

/** The claims action's target, as both installs make it. */
export const ZITADEL_CLAIMS_ACTION = Object.freeze({
  /** The target's name: an install finds its own target by it. */
  target: "stackra-claims",
  /** How long ZITADEL waits for the claims endpoint unless the install says otherwise, in seconds. */
  timeoutSeconds: 10,
  /** A call, not a webhook: ZITADEL fails the token when the claims endpoint fails, never issuing it without claims. */
  interruptOnError: true,
  /** The functions whose execution calls the target: the userinfo answer and the access token. */
  functions: Object.freeze(["preuserinfo", "preaccesstoken"] as const),
});
