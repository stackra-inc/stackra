/**
 * Stackra file contract:
 * Purpose: `RenewalAnswer`, what a renewal charge came to, the method the provider kept when it replaced the card
 *          (a network token update), and the provider's decline code when it failed.
 * Boundary: a type only. The decline code is the provider's short reason code (`insufficient_funds`), never card
 *           data.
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

  /**
   * Why a failed renewal failed: the provider's decline code (`insufficient_funds`, `card_declined`), or the payments
   * refusal's code when the provider gave none. Only on a failed answer; a code, never card data.
   */
  readonly declineCode?: string;
}
