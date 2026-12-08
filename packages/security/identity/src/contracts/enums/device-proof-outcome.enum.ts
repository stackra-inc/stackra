/**
 * Stackra file contract:
 * Purpose: `DeviceProofOutcome`, what a native app's device proof on one request came to (STA-3682, lifted from
 *          tanel-hq/agentic #172): `verified` (a genuine app on a genuine device, for this request), `absent` (no
 *          proof: a simulator, an older build, or not the app), `invalid` (a proof that does not hold) or
 *          `unverifiable` (a proof that cannot be checked now: no Play Integrity credential yet, or the platform not
 *          answering).
 * Boundary: an `Enum.of` value plus the type of the same name; counted in logs, never with anything that identifies
 *           the device or the person.
 * Runtime: isomorphic
 * Governing contract: STA-3682.
 */
import { Enum } from "@stackra/contracts";

/** The outcomes of a device proof. */
export const DeviceProofOutcome = Enum.of({
  /** A genuine app on a genuine device, bound to this request. */
  Verified: "verified",
  /** No proof came with the request. */
  Absent: "absent",
  /** A proof came and does not hold. */
  Invalid: "invalid",
  /** A proof came and cannot be checked now. */
  Unverifiable: "unverifiable",
});

/** One of the codes above. */
export type DeviceProofOutcome = Enum.Value<typeof DeviceProofOutcome>;
