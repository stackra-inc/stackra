/**
 * Stackra file contract:
 * Purpose: `LoginRotation`, what `rotateDataLogin` answers for one login role group: the rotation record and, for the
 *          `hd` role of a database behind Hyperdrive, the configuration it updated.
 * Boundary: type only; names, times and ids only, never a password.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 9; proposed, STA-3616).
 */
import type { HyperdriveRef } from "#core/types/hyperdrive-ref.type";
import type { RotationRecord } from "#core/types/rotation-record.type";

/** One login's rotation. */
export interface LoginRotation {
  /** The rotation record: names and times only. */
  readonly rotation: RotationRecord;
  /** The Hyperdrive configuration updated with the new `hd` credentials, when there is one. */
  readonly hyperdrive?: HyperdriveRef;
}
