/**
 * Stackra file contract:
 * Purpose: `DeviceProofJudgement`, what `DeviceAttestationService.judge` answers for one native request: the proof's
 *          outcome and whether the strict limits apply (only in `enforce` mode, and then for every outcome but
 *          `verified`).
 * Boundary: a type only. The host maps `strict` to `CodeSendTier.NativeUnattested` for the email-code send limits
 *           (STA-3683) and `native` otherwise.
 * Runtime: isomorphic
 * Governing contract: STA-3682; STA-3683.
 */
import type { DeviceProofOutcome } from "#contracts/enums/device-proof-outcome.enum";

/** The outcome of a device proof and whether it tightens the limits. */
export interface DeviceProofJudgement {
  /** What the proof came to. */
  readonly outcome: DeviceProofOutcome;

  /** Whether the strict limits apply to this request. */
  readonly strict: boolean;
}
