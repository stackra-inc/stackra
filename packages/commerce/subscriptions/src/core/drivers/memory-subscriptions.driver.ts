/**
 * Stackra file contract:
 * Purpose: `MemorySubscriptionsDriver`, an in-memory `Subscriptions` for tests, development and one-process hosts.
 * Boundary: the memory driver (ADR 0266); name `memory`. Nothing survives a restart, so a host that bills real money
 *           binds a durable driver.
 * Runtime: isomorphic
 * Governing contract: ADR 0266 (decision 2); STA-3541.
 */
import { Driver } from "@stackra/container";

import { SubscriptionStatus } from "#contracts/enums/subscription-status.enum";
import { Subscriptions } from "#contracts/ports/subscriptions.port";
import type { Subscription } from "#contracts/types/subscription.type";

/** When a subscription is next due, or null when it is not waiting on time. */
function dueAt(subscription: Subscription): number | null {
  if (
    subscription.status === SubscriptionStatus.Active ||
    subscription.status === SubscriptionStatus.Trialing
  )
    return (subscription.nextRetryAt ?? subscription.currentPeriodEnd).getTime();
  if (subscription.status === SubscriptionStatus.PastDue)
    return subscription.nextRetryAt?.getTime() ?? null;
  return null;
}

/**
 * Subscriptions in a Map.
 *
 * @example
 * const service = new SubscriptionService(new MemorySubscriptionsDriver(), plans, payments);
 */
export class MemorySubscriptionsDriver extends Driver(Subscriptions) {
  /** Subscriptions by id. */
  private readonly rows = new Map<string, Subscription>();

  /** One subscription by id. */
  async find(id: string): Promise<Subscription | null> {
    return this.rows.get(id) ?? null;
  }

  /** A customer's subscriptions that have not ended, newest first. */
  async ofCustomer(customerId: string): Promise<readonly Subscription[]> {
    return [...this.rows.values()]
      .filter((row) => row.customerId === customerId && row.status !== SubscriptionStatus.Canceled)
      .toSorted((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /** Whether any of the customer's subscriptions, ended ones included, started with a trial. */
  async hasTrialed(customerId: string): Promise<boolean> {
    for (const row of this.rows.values())
      if (row.customerId === customerId && row.trialEndsAt !== undefined) return true;
    return false;
  }

  /** Writes one subscription. */
  async save(subscription: Subscription): Promise<void> {
    this.rows.set(subscription.id, subscription);
  }

  /** The due ones, oldest due first. */
  async due(now: Date, limit: number): Promise<readonly Subscription[]> {
    return [...this.rows.values()]
      .map((row) => ({ row, at: dueAt(row) }))
      .filter(
        (each): each is { row: Subscription; at: number } =>
          each.at !== null && each.at <= now.getTime(),
      )
      .toSorted((a, b) => a.at - b.at)
      .slice(0, limit)
      .map((each) => each.row);
  }
}
