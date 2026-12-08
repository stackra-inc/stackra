/**
 * Stackra file contract:
 * Purpose: `CreditPack`, a one-off bundle of usage credits a customer buys: its code, how many credits, its price
 *          and how long the credits last.
 * Boundary: a type only; packs are host data served through `SubscriptionPlans`. Credits are whole numbers.
 * Runtime: isomorphic
 * Governing contract: STA-3541 (credit packs).
 */
import type { Money } from "@stackra/money";

/** A credit pack. */
export interface CreditPack {
  /** The pack's code, e.g. `credits_500`. */
  readonly code: string;

  /** Credits it grants. */
  readonly credits: number;

  /** What it costs. */
  readonly price: Money;

  /** Days the credits last from purchase; 0 never expires. */
  readonly expiresInDays: number;
}
