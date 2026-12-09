/**
 * Stackra file contract:
 * Purpose: `MemorySecretsStoreDriver`, the `memory` driver of the `SecretsStore` port (STA-3858): store secret names per
 *          store id, for unit tests. A second create of a name answers `exists` and keeps the first, as the store does.
 * Boundary: no network. It records names only and drops each value as it arrives, except a fingerprint test helpers
 *           can compare (`sameValue`), so a test can prove a copy is the vault's value without the value ever being
 *           printed.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 8); ADR 0525 (amendment of 2026-12-09); ADR 0173; STA-3858.
 */
import { Driver } from "@stackra/container";

import { SecretsStore } from "#core/ports/secrets-store.port";

/**
 * The Secrets Store in memory.
 *
 * @example
 * const store = new MemorySecretsStoreDriver();
 * await store.create("store-1", "billing_staging_key", value);
 * store.secrets.get("store-1"); // Set { "billing_staging_key" }
 */
export class MemorySecretsStoreDriver extends Driver(SecretsStore) {
  /** The driver's name. */
  readonly driver: string = "memory";

  /** Names per store id. */
  readonly secrets = new Map<string, Set<string>>();

  /** Every create that wrote, in order (`store-1/billing_staging_key`). */
  readonly calls: string[] = [];

  /** Values by `<store>/<name>`; private, compared only through `sameValue`. */
  private readonly values = new Map<string, string>();

  /** The names in a store. */
  override async names(storeId: string): Promise<readonly string[]> {
    return [...(this.secrets.get(storeId) ?? [])];
  }

  /** Creates when absent. */
  override async create(
    storeId: string,
    name: string,
    value: string,
  ): Promise<"created" | "exists"> {
    const names = this.secrets.get(storeId) ?? new Set<string>();
    this.secrets.set(storeId, names);
    if (names.has(name)) return "exists";
    names.add(name);
    this.values.set(`${storeId}/${name}`, value);
    this.calls.push(`${storeId}/${name}`);
    return "created";
  }

  /** Whether the stored value equals `value` (for a test's copy check; answers a boolean, never the value). */
  sameValue(storeId: string, name: string, value: string): boolean {
    return this.values.get(`${storeId}/${name}`) === value;
  }
}
