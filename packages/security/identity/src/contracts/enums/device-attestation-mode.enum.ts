/**
 * Stackra file contract:
 * Purpose: `DeviceAttestationMode`, how a deployment uses native device attestation (STA-3682): `off` (no proof is
 *          checked), `monitor` (every proof is checked and its outcome recorded, nothing is refused or tightened: the
 *          default, so a team watches the numbers first) or `enforce` (a request without a verified proof gets the
 *          strict send limits, and `DeviceAttestationService.assertVerified` refuses it).
 * Boundary: an `Enum.of` value plus the type of the same name; the deployment's value is the
 *           `DeviceAttestationConfig.mode` setting, never code.
 * Runtime: isomorphic
 * Governing contract: STA-3682.
 */
import { Enum } from "@stackra/contracts";

/** The device attestation modes. */
export const DeviceAttestationMode = Enum.of({
  /** No proof is checked. */
  Off: "off",
  /** Proofs are checked and recorded; nothing is refused (the default). */
  Monitor: "monitor",
  /** An unverified request gets the strict limits and may be refused. */
  Enforce: "enforce",
});

/** One of the codes above. */
export type DeviceAttestationMode = Enum.Value<typeof DeviceAttestationMode>;
