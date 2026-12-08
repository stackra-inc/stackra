/**
 * Stackra file contract:
 * Purpose: `RenewalCharge`, one merchant-initiated charge of a subscription period: the reference, the amount, the
 *          saved method and the statement text.
 * Boundary: a type only. The reference is stable per period and attempt (`sub_<id>:<period end>:<attempt>`), so a
 *           charge whose answer was lost is looked up, never charged twice.
 * Runtime: isomorphic
 * Governing contract: STA-3541 (renewals).
 */
import type { Money } from "@stackra/money";
import type { SavedMethod } from "@stackra/payments/contracts";

/** A renewal charge. */
export interface RenewalCharge {
  /** One payment per reference. */
  readonly reference: string;

  /** The period's amount. */
  readonly amount: Money;

  /** The saved method. */
  readonly method: SavedMethod;

  /** What the customer's statement shows. */
  readonly description: string;
}
