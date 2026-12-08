/**
 * Stackra file contract:
 * Purpose: `DeviceAttestationConfig`, the configuration of native device attestation (key
 *          `identity.device_attestation`): the mode (`monitor` by default: check and record, refuse nothing), the
 *          challenge's lifetime and the prefix the proof payload starts with.
 * Boundary: a configuration class over `DeviceAttestationOptions` with no env map and no secret. The mode is the
 *           dashboard-editable switch (runway `config.identity.device_attestation.mode`): a team watches the outcomes
 *           in monitor mode, then sets `enforce`. Read by `DeviceAttestationService` only; server only.
 * Runtime: isomorphic
 * Governing contract: STA-3682; ADR 0294 (decisions 19 and 20).
 */
import { Config } from "@stackra/config";

import { DeviceAttestationOptions } from "#core/schemas/device-attestation-options.schema";

/**
 * The device attestation configuration.
 *
 * @example
 * import { DeviceAttestationConfig as BaseDeviceAttestationConfig, DeviceAttestationMode } from "@stackra/identity";
 *
 * export class DeviceAttestationConfig extends BaseDeviceAttestationConfig {
 *   override mode = DeviceAttestationMode.Enforce;
 * }
 */
export class DeviceAttestationConfig extends Config({ schema: DeviceAttestationOptions }) {}
