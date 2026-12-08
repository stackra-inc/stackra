/**
 * Stackra file contract:
 * Purpose: `AppleAppAttestOptions`, the shape of `AppleAppAttestConfig`: the App ID App Attest signs for and whether a
 *          development build's keys pass (STA-3682).
 * Boundary: a shape class; it registers this package's own schema (`APPLE_APP_ATTEST_CONFIG_SCHEMA`) when the module
 *           loads. Public values only.
 * Runtime: isomorphic
 * Governing contract: STA-3682; ADR 0294 (decisions 19 and 26).
 */
import { registerSchemas, Schema } from "@stackra/validation";

import { APPLE_APP_ATTEST_CONFIG_SCHEMA } from "#core/constants/apple-app-attest-config-schema.constant";

/**
 * The App Attest verifier settings.
 *
 * @example
 * export class AppleAppAttestConfig extends BaseAppleAppAttestConfig {
 *   override appId = "ABCDE12345.com.acme.app";
 * }
 */
export class AppleAppAttestOptions extends Schema {
  /** `<team id>.<bundle id>` of the app; empty until runway sets it. */
  appId = "";

  /** Whether a development build's keys pass; on only for a development deployment. */
  allowDevelopment = false;
}

registerSchemas([[AppleAppAttestOptions, APPLE_APP_ATTEST_CONFIG_SCHEMA]]);
