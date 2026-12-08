/**
 * Stackra file contract:
 * Purpose: `AppleAppAttestConfig`, the configuration of the Apple App Attest verifier (key `identity.app_attest`): the
 *          App ID attestations must be made for (`<team id>.<bundle id>`) and whether development keys pass.
 * Boundary: a configuration class over `AppleAppAttestOptions` with no env map and no secret: the App ID is public and
 *           comes from the app's runway identity (`mobile.<app>.identity.ios`). Empty App ID: the verifier refuses
 *           every attestation and answers `unverifiable` for assertions. Read by `AppleAppAttestVerifierDriver` only.
 * Runtime: isomorphic
 * Governing contract: STA-3682; ADR 0294 (decisions 19 and 20).
 */
import { Config } from "@stackra/config";

import { AppleAppAttestOptions } from "#core/schemas/apple-app-attest-options.schema";

/**
 * The App Attest verifier configuration.
 *
 * @example
 * export class AppleAppAttestConfig extends BaseAppleAppAttestConfig {
 *   override appId = "ABCDE12345.com.acme.app";
 * }
 */
export class AppleAppAttestConfig extends Config({ schema: AppleAppAttestOptions }) {}
