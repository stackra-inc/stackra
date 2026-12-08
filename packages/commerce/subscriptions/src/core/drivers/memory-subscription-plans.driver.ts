/**
 * Stackra file contract:
 * Purpose: `MemorySubscriptionPlansDriver`, an in-memory `SubscriptionPlans` over fixed lists of prices and packs,
 *          for tests and hosts whose catalogue does not change at runtime.
 * Boundary: the memory driver (ADR 0266); name `memory`. A host whose admins edit the catalogue binds a database
 *           driver. `offer` replaces the lists.
 * Runtime: isomorphic
 * Governing contract: ADR 0266 (decision 2); STA-3541.
 */
import { Driver } from "@stackra/container";

import { SubscriptionPlans } from "#contracts/ports/subscription-plans.port";
import type { CreditPack } from "#contracts/types/credit-pack.type";
import type { SubscriptionPrice } from "#contracts/types/subscription-price.type";

/**
 * The catalogue in arrays.
 *
 * @example
 * const plans = new MemorySubscriptionPlansDriver();
 * plans.offer([proMonthly], [credits500]);
 */
export class MemorySubscriptionPlansDriver extends Driver(SubscriptionPlans) {
  /** The prices on sale. */
  private priceList: readonly SubscriptionPrice[] = [];

  /** The packs on sale. */
  private packList: readonly CreditPack[] = [];

  /** Replaces the catalogue. */
  offer(prices: readonly SubscriptionPrice[], packs: readonly CreditPack[] = []): void {
    this.priceList = prices;
    this.packList = packs;
  }

  /** One price by id. */
  async price(id: string): Promise<SubscriptionPrice | null> {
    return this.priceList.find((price) => price.id === id) ?? null;
  }

  /** Every price on sale. */
  async prices(): Promise<readonly SubscriptionPrice[]> {
    return this.priceList;
  }

  /** One pack by code. */
  async creditPack(code: string): Promise<CreditPack | null> {
    return this.packList.find((pack) => pack.code === code) ?? null;
  }

  /** Every pack on sale. */
  async creditPacks(): Promise<readonly CreditPack[]> {
    return this.packList;
  }
}
