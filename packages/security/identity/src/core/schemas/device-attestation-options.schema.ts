/**
 * Stackra file contract:
 * Purpose: `DeviceAttestationOptions`, the shape of `DeviceAttestationConfig`: the mode, how long a challenge may be
 *          used in, and the prefix of the text a proof signs (STA-3682, the values Tanel runs, tanel-hq/agentic #172).
 * Boundary: a shape class; it registers this package's own schema (`DEVICE_ATTESTATION_CONFIG_SCHEMA`) when the module
 *           loads. No secret: the Play Integrity service account belongs to the verifier driver's own configuration.
 * Runtime: isomorphic
 * Governing contract: STA-3682; ADR 0294 (decisions 19 and 26).
 */
import { Field, Int, registerSchemas, Schema } from "@stackra/validation";

import { DeviceAttestationMode } from "#contracts/enums/device-attestation-mode.enum";
import { DEVICE_ATTESTATION_CONFIG_SCHEMA } from "#core/constants/device-attestation-config-schema.constant";

/**
 * The device attestation settings.
 *
 * @example
 * export class DeviceAttestationConfig extends BaseDeviceAttestationConfig {
 *   override challengeSeconds = 120;
 * }
 */
export class DeviceAttestationOptions extends Schema {
  /** `off`, `monitor` (the default: check and record, refuse nothing) or `enforce`. */
  // reason: one of the mode codes, which the shipped schema's enum checks
  @Field(DEVICE_ATTESTATION_CONFIG_SCHEMA.shape.mode)
  mode: DeviceAttestationMode = DeviceAttestationMode.Monitor;

  /** Seconds a challenge may be used in, once. */
  @Int({
    min: 30,
    max: 3600,
  })
  challengeSeconds = 300;

  /** The prefix of the text a proof signs (`<prefix>:<challenge>:<address>`); the app builds the same text. */
  payloadPrefix = "stackra-device-proof";
}

registerSchemas([[DeviceAttestationOptions, DEVICE_ATTESTATION_CONFIG_SCHEMA]]);
