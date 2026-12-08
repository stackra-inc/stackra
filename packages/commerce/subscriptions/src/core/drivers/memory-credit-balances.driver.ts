/**
 * Stackra file contract:
 * Purpose: `MemoryCreditBalancesDriver`, an in-memory `CreditBalances` for tests, development and one-process hosts:
 *          grants by id, and the keys already spent with the balance they left.
 * Boundary: the memory driver (ADR 0266); name `memory`. JavaScript runs one step at a time, so a spend reads and
 *           writes with no other call between, as a database driver does under a row lock.
 * Runtime: isomorphic
 * Governing contract: ADR 0266 (decision 2); STA-3541.
 */
import { Driver } from "@stackra/container";

import { CreditBalances } from "#contracts/ports/credit-balances.port";
import type { CreditGrant } from "#contracts/types/credit-grant.type";

/** Whether `grant` still counts at `now`. */
function isLive(grant: CreditGrant, now: Date): boolean {
  return (
    grant.remaining > 0 &&
    (grant.expiresAt === undefined || grant.expiresAt.getTime() > now.getTime())
  );
}

/**
 * Credits in Maps.
 *
 * @example
 * const credits = new CreditService(plans, new MemoryCreditBalancesDriver(), payments);
 */
export class MemoryCreditBalancesDriver extends Driver(CreditBalances) {
  /** Grants by id. */
  private readonly grants = new Map<string, CreditGrant>();

  /** The balance left by each spend, by `<customer>:<key>`. */
  private readonly spent = new Map<string, number>();

  /** Stores a grant once. */
  async grant(grant: CreditGrant): Promise<boolean> {
    if (this.grants.has(grant.id)) return false;
    this.grants.set(grant.id, grant);
    return true;
  }

  /** The live grants, soonest to expire first (never-expiring last). */
  async live(customerId: string, now: Date): Promise<readonly CreditGrant[]> {
    return [...this.grants.values()]
      .filter((grant) => grant.customerId === customerId && isLive(grant, now))
      .toSorted(
        (a, b) =>
          (a.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY) -
            (b.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY) ||
          a.grantedAt.getTime() - b.grantedAt.getTime(),
      );
  }

  /** Spends once per key, all or nothing. */
  async spend(customerId: string, credits: number, key: string, now: Date): Promise<number | null> {
    const done = this.spent.get(`${customerId}:${key}`);
    if (done !== undefined) return done;
    const live = await this.live(customerId, now);
    const available = live.reduce((sum, grant) => sum + grant.remaining, 0);
    if (available < credits) return null;
    let owed = credits;
    for (const grant of live) {
      if (owed === 0) break;
      const take = Math.min(owed, grant.remaining);
      this.grants.set(grant.id, { ...grant, remaining: grant.remaining - take });
      owed -= take;
    }
    const left = available - credits;
    this.spent.set(`${customerId}:${key}`, left);
    return left;
  }
}
