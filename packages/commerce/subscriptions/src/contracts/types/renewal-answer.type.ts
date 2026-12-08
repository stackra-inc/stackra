/**
 * Stackra file contract:
 * Purpose: `RenewalAnswer`, what a renewal charge came to, and the method the provider kept when it replaced the card
 *          (a network token update).
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3541.
 */
import type { SavedMethod } from "@stackra/payments/contracts";

import type { RenewalOutcome } from "#contracts/enums/renewal-outcome.enum";

/** A renewal's answer. */
export interface RenewalAnswer {
  /** Paid, failed or pending. */
  readonly outcome: RenewalOutcome;

  /** The method to keep for the next renewal, when the provider gave a new one. */
  readonly method?: SavedMethod;
}
