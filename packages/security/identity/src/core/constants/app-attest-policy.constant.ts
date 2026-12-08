/**
 * Stackra file contract:
 * Purpose: `APP_ATTEST_POLICY`, the fixed values of Apple App Attest's server checks: the certificate extension that
 *          carries the attestation's nonce and the AAGUIDs of a production key (every store and TestFlight build) and
 *          a development key, plus the App ID the test support signs for.
 * Boundary: values only; no secret. The App ID a deployment checks against is `AppleAppAttestOptions.appId`, from the
 *           app's runway identity (team id and bundle id), never this file's test value.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

/** App Attest's fixed values. */
export const APP_ATTEST_POLICY = {
  /** The App ID the test support attests for (a made-up team id and bundle id). */
  appleAppId: "ABCDE12345.com.acme.app",
  /** The App Attest certificate extension that carries the attestation's nonce. */
  nonceExtension: "1.2.840.113635.100.8.2",
  /** The AAGUID of a key made by a store or TestFlight build (the entitlement's `production`). */
  productionAaguid: "appattest\0\0\0\0\0\0\0",
  /** The AAGUID of a key made by a development build; accepted only where development keys are allowed. */
  developmentAaguid: "appattestdevelop",
} as const;
