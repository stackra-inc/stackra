/**
 * Stackra file contract:
 * Purpose: `MemoryServiceAccountsDriver`, the in-memory driver of the `ServiceAccounts` port: user ids by user name in a
 *          map, a stand-in key file per issued key, each account's key expiries (so `keyExpiry` answers the latest), and
 *          every creation and issue recorded in order (names and ids only).
 * Boundary: calls nothing outside the process. Seed `accounts` (and `keys`) for what the identity provider already has. A stand-in
 *           key file holds no real key; it has the shape the token driver reads.
 * Runtime: node
 * Governing contract: ADR 0209 (decision 3); STA-3586.
 */
import { Driver } from "@stackra/container";

import { ServiceAccounts } from "#core/ports/service-accounts.port";
import type { ServiceAccountKey } from "#core/types/service-account-key.type";

/**
 * Service accounts in memory.
 *
 * @example
 * const accounts = new MemoryServiceAccountsDriver();
 * accounts.accounts.set("svc.pay.payments.production", "312909075212468632");
 */
export class MemoryServiceAccountsDriver extends Driver(ServiceAccounts) {
  /** User ids by user name. */
  readonly accounts = new Map<string, string>();

  /** Each account's key expiries, by user id; a test seeds an existing key here. */
  readonly keys = new Map<string, Date[]>();

  /** Every creation and issue, in order: `create <userName>`, `issueKey <userId> <expiresAt>`. */
  readonly calls: string[] = [];

  /** The user id, or `null`. */
  override async find(userName: string): Promise<string | null> {
    return this.accounts.get(userName) ?? null;
  }

  /** Creates the account with the next stand-in user id. */
  override async create(userName: string): Promise<string> {
    this.calls.push(`create ${userName}`);
    const id = String(900_000 + this.accounts.size + 1);
    this.accounts.set(userName, id);
    return id;
  }

  /** The latest of the account's key expiries, or `null` when it has no key. */
  override async keyExpiry(userId: string): Promise<Date | null> {
    const dates = this.keys.get(userId) ?? [];
    return dates.length === 0 ? null : new Date(Math.max(...dates.map((date) => date.getTime())));
  }

  /** Issues a stand-in key file for `userId` and records its expiry. */
  override async issueKey(userId: string, expiresAt: Date): Promise<ServiceAccountKey> {
    this.calls.push(`issueKey ${userId} ${expiresAt.toISOString()}`);
    this.keys.set(userId, [...(this.keys.get(userId) ?? []), expiresAt]);
    const id = `key-${this.calls.length}`;
    return {
      id,
      file: JSON.stringify({ type: "serviceaccount", keyId: id, key: "stand-in", userId }),
    };
  }
}
