/**
 * Stackra file contract:
 * Purpose: the `SubscriptionPlans` port: the catalogue of recurring prices and credit packs the host sells.
 * Boundary: an abstract class that is its own token. The catalogue is data (a dashboard edits it); the memory driver
 *           (`MemorySubscriptionPlansDriver`) serves tests and hosts with a fixed list. A price or pack that is no
 *           longer sold can still be read by id, so existing subscriptions keep renewing.
 * Runtime: isomorphic
 * Governing contract: STA-3541 (recurring plans, credit packs); configuration, not code.
 */
import { Port } from "@stackra/contracts";

import type { CreditPack } from "#contracts/types/credit-pack.type";
import type { SubscriptionPrice } from "#contracts/types/subscription-price.type";

/**
 * Reads the catalogue.
 *
 * @example
 * const price = await plans.price("pro_monthly_sar");
 */
export abstract class SubscriptionPlans extends Port {
  /** The price `id`, or null. */
  abstract price(id: string): Promise<SubscriptionPrice | null>;

  /** The prices on sale. */
  abstract prices(): Promise<readonly SubscriptionPrice[]>;

  /** The credit pack `code`, or null. */
  abstract creditPack(code: string): Promise<CreditPack | null>;

  /** The credit packs on sale. */
  abstract creditPacks(): Promise<readonly CreditPack[]>;
}
