/**
 * Stackra file contract:
 * Purpose: the `CreditBalances` port: where credit grants are kept and spent.
 * Boundary: an abstract class that is its own token. `grant` is idempotent on the grant's id (the payment reference);
 *           `spend` is idempotent on its key and takes from the grants that expire first, all or nothing. The memory
 *           driver (`MemoryCreditBalancesDriver`) serves tests and one-process hosts; a database driver spends under a
 *           row lock.
 * Runtime: isomorphic
 * Governing contract: STA-3541 (credit packs).
 */
import { Port } from "@stackra/contracts";

import type { CreditGrant } from "#contracts/types/credit-grant.type";

/**
 * Keeps the credits.
 *
 * @example
 * const left = await balances.spend("usr_1", 20, "job_42", now);
 */
export abstract class CreditBalances extends Port {
  /**
   * Stores `grant` unless one with its id exists.
   *
   * @returns false when it already existed.
   */
  abstract grant(grant: CreditGrant): Promise<boolean>;

  /** The customer's grants with credits left that have not expired at `now`, soonest to expire first. */
  abstract live(customerId: string, now: Date): Promise<readonly CreditGrant[]>;

  /**
   * Spends `credits` once per `key`.
   *
   * @returns the credits left after it, or null when the live balance is short (nothing is spent).
   */
  abstract spend(
    customerId: string,
    credits: number,
    key: string,
    now: Date,
  ): Promise<number | null>;
}
