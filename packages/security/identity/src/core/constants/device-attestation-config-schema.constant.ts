/**
 * Stackra file contract:
 * Purpose: `DEVICE_ATTESTATION_CONFIG_SCHEMA`, the zod schema this package ships for `DeviceAttestationConfig`
 *          (exported as `DeviceAttestationConfig$`): the mode, the challenge's lifetime and the payload prefix.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults, which equal `DeviceAttestationOptions`' initializers (tested): monitor mode, five minutes,
 *           `stackra-device-proof`.
 * Runtime: isomorphic
 * Governing contract: STA-3682; ADR 0294 (decision 26).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { DeviceAttestationMode } from "#contracts/enums/device-attestation-mode.enum";

// shortcut: authored until gen compiles this package's DeviceAttestationOptions into #stackra/schemas (STA-339).
/** The shipped `DeviceAttestationConfig$`. */
export const DEVICE_ATTESTATION_CONFIG_SCHEMA = z.object({
  mode: z.enum(Enum.values(DeviceAttestationMode)).default(DeviceAttestationMode.Monitor),
  challengeSeconds: z.number().int().min(30).max(3600).default(300),
  payloadPrefix: z
    .string()
    .regex(/^[a-z][a-z0-9-]{2,40}$/)
    .default("stackra-device-proof"),
});
