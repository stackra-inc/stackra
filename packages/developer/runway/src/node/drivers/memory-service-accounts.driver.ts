/**
 * Stackra file contract:
 * Purpose: `MemoryServiceAccountsDriver`, the in-memory driver of the `ServiceAccounts` port: user ids by user name in a
 *          map, a stand-in key file per issued key, each account's key expiries (so `keyExpiry` answers the latest), and
 *          the metadata of each key it issued (so `listKeys` and `revokeKey` work), and every creation, issue and
 *          revocation recorded in order (names and ids only). A seeded expiry lists as a key issued at the epoch.
 * Boundary: calls nothing outside the process. Seed `accounts` (and `keys`) for what the identity provider already has. A stand-in
 *           key file holds no real key; it has the shape the token driver reads.
 * Runtime: node
 * Governing contract: ADR 0209 (decision 3); STA-3586; STA-3977 (F9).
 */
import { Driver } from "@stackra/container";

import { ServiceAccounts } from "#core/ports/service-accounts.port";
import type { ServiceAccountKey } from "#core/types/service-account-key.type";
import type { ServiceAccountKeyInfo } from "#core/types/service-account-key-info.type";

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

  /** The metadata of each key `issueKey` issued, by user id; a test may seed a key with its issue date here. */
  readonly issued = new Map<string, ServiceAccountKeyInfo[]>();

  /**
   * Every creation, issue and revocation, in order: `create <userName>`, `issueKey <userId> <expiresAt>`,
   * `revokeKey <userId> <keyId>`.
   */
  readonly calls: string[] = [];

  /** The clock an issued key's date comes from; a test replaces it. */
  now: () => Date = () => new Date();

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
    this.issued.set(userId, [
      ...(this.issued.get(userId) ?? []),
      { id, createdAt: this.now(), expiresAt },
    ]);
    return {
      id,
      file: JSON.stringify({ type: "serviceaccount", keyId: id, key: "stand-in", userId }),
    };
  }

  /**
   * The issued keys' metadata, and each seeded expiry with no issued key behind it as a key `seed-<n>` issued at the
   * epoch.
   */
  override async listKeys(userId: string): Promise<readonly ServiceAccountKeyInfo[]> {
    const issued = this.issued.get(userId) ?? [];
    const seeded = (this.keys.get(userId) ?? [])
      .filter((expiresAt) => !issued.some((key) => key.expiresAt.getTime() === expiresAt.getTime()))
      .map((expiresAt, index) => ({ id: `seed-${index + 1}`, createdAt: new Date(0), expiresAt }));
    return [...seeded, ...issued];
  }

  /** Removes the key from the issued list (and its expiry from `keys`) and records the revocation. */
  override async revokeKey(userId: string, keyId: string): Promise<void> {
    this.calls.push(`revokeKey ${userId} ${keyId}`);
    const key = (await this.listKeys(userId)).find((candidate) => candidate.id === keyId);
    if (key === undefined) return;
    this.issued.set(
      userId,
      (this.issued.get(userId) ?? []).filter((candidate) => candidate.id !== keyId),
    );
    const expiries = this.keys.get(userId) ?? [];
    const at = expiries.findIndex((expiresAt) => expiresAt.getTime() === key.expiresAt.getTime());
    if (at !== -1)
      this.keys.set(
        userId,
        expiries.filter((_, index) => index !== at),
      );
  }
}
