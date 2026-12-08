/**
 * Stackra file contract:
 * Purpose: `SecretKeyProviderDriver`, the `secret` driver of @stackra/contracts' `KeyProvider` (ADR 0188 decision 2,
 *          amendment of 2026-12-08): a root key held as a secret (on Cloudflare Workers, in the Secrets Store) wraps
 *          each tenant's data keys with Web Crypto (AES-256-GCM key wrapping, the tenant, key id and root version as
 *          additional data). One instance serves every tenant: it reads the running call's tenant, lists that tenant's
 *          wrapped keys and re-wraps from `TenantDataKeyStore`, mints the first key on the tenant's first seal, and opens
 *          each key with the root version that wrapped it. `rotate()` adds the tenant's next data key; `rewrap()`
 *          re-wraps the tenant's keys under the current root version after a root rotation, so the older version can
 *          be dropped once every tenant is swept. It needs no cloud role and no AWS, and runs on Node and workerd alike.
 * Boundary: a container driver over `TenantKeysConfig` (the secret's name and the cache bounds), the bound
 *           `SecretStore` (@stackra/config, read by name, never listed) and `TenantDataKeyStore`. It keeps no state an
 *           isolate needs to open data beyond a cache: every key opens in any instance from the root key secret and
 *           the store alone, so data one Worker isolate sealed another opens. The root key secret is read and checked
 *           when the driver is built, so an unset or malformed secret fails the first resolve with a `RangeError` that
 *           names the secret, never a value; it is read again on each cache load, so a store that reloads its values
 *           brings a rotated root key in without a restart. Unwrapped keys are cached per tenant for `cacheSeconds`
 *           and in at most `cacheTenants` tenants (`TenantKeyCache`), never logged. A platform call (no tenant) is
 *           refused. Ids `k1`, `k2`, …: `current()` is the newest, `byId()` opens every older one, and none is retired
 *           while the tenant exists. Lists `worker` in `runtimes` (ADR 0542 decision 5): it imports nothing workerd
 *           cannot run under `nodejs_compat` (Web Crypto, and `AsyncLocalStorage` for the call's tenant) and reaches
 *           storage only through ports.
 * Runtime: node
 * Governing contract: ADR 0188 (decision 2 and its amendments of 2026-11-09 and 2026-12-08); ADR 0173 (nobody reads a
 *                     value); ADR 0542 (decision 5); ADR 0415 (the encryption context this mirrors).
 */
import type { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import { KeyProvider } from "@stackra/contracts";
import type { DataKey, PublicId, WrappedDataKey } from "@stackra/contracts";

import type { TenantKeysConfig } from "#config/tenant-keys.config";
import type { TenantDataKeyStore } from "#contracts/ports/tenant-data-key-store.port";
import type { DataKeyWrap } from "#contracts/types/data-key-wrap.type";
import { TENANT_DATA_KEY_WRAP_FORMAT } from "#core/constants/tenant-data-key-wrap-format.constant";
import { importTenantRootKeys } from "#core/functions/import-tenant-root-keys.function";
import { unwrapTenantDataKey } from "#core/functions/unwrap-tenant-data-key.function";
import { wrapTenantDataKey } from "#core/functions/wrap-tenant-data-key.function";
import { wrappedByOf } from "#core/functions/wrapped-by-of.function";
import type { TenantRootKeyring } from "#core/types/tenant-root-keyring.type";
import { TenantKeyCache } from "#core/values/tenant-key-cache.value";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";

/** One tenant's keys as a load opened them: the key, or why it did not open. */
interface TenantKeys {
  /** The tenant's key ids, oldest first. */
  readonly ids: readonly string[];
  /** Each key that opened, by id. */
  readonly opened: ReadonlyMap<string, DataKey>;
  /** Why each key that did not open failed, by id (a `RangeError` naming the id and root label only). */
  readonly refused: ReadonlyMap<string, RangeError>;
}

/**
 * Every tenant's data keys, wrapped by a root key from the secret store.
 * @example
 * const keys = new SecretKeyProviderDriver(config, secrets, store); // reads STACKRA_TENANT_ROOT_KEYS by name
 * await tenancy.withTenant(actor, async () => cipher(await keys.current()));
 */
export class SecretKeyProviderDriver extends Driver(KeyProvider, { runtimes: ["node", "worker"] }) {
  /** The root key secret's name and the cache bounds. */
  private readonly config: TenantKeysConfig;

  /** Where the root key secret is read from, by name. */
  private readonly secrets: SecretStore;

  /** Where each tenant's wrapped keys live. */
  private readonly store: TenantDataKeyStore;

  /** Each tenant's opened keys, once loaded. */
  private cache: TenantKeyCache<TenantKeys> | undefined;

  /** The keyring last imported, and the secret value it came from (compared, never logged or returned). */
  private ring: { readonly from: string; readonly keys: Promise<TenantRootKeyring> } | undefined;

  /**
   * Reads and checks the root key secret, so an unset or malformed one fails here, at the first resolve.
   *
   * @param config - the root key secret's name (`rootKeysSecret`) and the cache bounds.
   * @param secrets - the runtime's secret store (on Workers, the Secrets Store values the boot read).
   * @param store - where each tenant's wrapped keys live.
   * @throws RangeError when the root key secret is unset, blank or not `r<version>:<32 bytes, base64url>`.
   */
  constructor(config: TenantKeysConfig, secrets: SecretStore, store: TenantDataKeyStore) {
    super();
    this.config = config;
    this.secrets = secrets;
    this.store = store;
    // a synchronous check of the value's shape, so a missing binding is a boot error and not a first-seal one; the
    // import (Web Crypto is asynchronous) runs on first use and repeats the full check
    const value = this.secrets.get(this.config.rootKeysSecret);
    // the same separators the import splits on: a value of only commas and spaces holds no version
    if (value === undefined || value.split(/[\s,]+/u).every((entry) => entry === ""))
      throw new RangeError(
        `The tenant root key secret ${this.config.rootKeysSecret} is not set: the secret KeyProvider driver has no root key to wrap tenant data keys with. Create it as r1:<32 random bytes, base64url> and bind it (on Cloudflare Workers, through the Secrets Store)`,
      );
  }

  /**
   * The running tenant's newest key, minted on its first seal.
   * @throws RangeError for a platform call, or when the newest key does not open under the root key secret.
   */
  async current(): Promise<DataKey> {
    const keys = await this.keysOf(this.tenant());
    // keysOf mints the first key, so the list is never empty
    return this.opened(keys, keys.ids.at(-1) as string);
  }

  /**
   * The running tenant's key `id`, for data sealed before a rotation.
   * @throws RangeError for a platform call, an id the tenant has no key for, or a key that does not open.
   */
  async byId(id: string): Promise<DataKey> {
    return this.opened(await this.keysOf(this.tenant()), id);
  }

  /**
   * Adds the running tenant's next data key, wrapped by the current root version, and makes it current; every older
   * key keeps opening its data.
   * @throws RangeError for a platform call, or an unset or malformed root key secret.
   */
  async rotate(): Promise<DataKey> {
    const tenant = this.tenant();
    const held = await this.store.list(tenant);
    await this.mint(tenant, held.length + 1);
    this.caches().forget(tenant);
    return this.current();
  }

  /**
   * Re-wraps the running tenant's keys under the current root version: each key no wrapping of the current version
   * holds yet is opened with the version that wrapped it and appended to the store wrapped again (`addWrap`). Run it
   * for every tenant after a root rotation; once every tenant reports nothing left, the older version can leave the
   * secret.
   *
   * @returns how many keys this call re-wrapped (0 when every key already has a current wrapping).
   * @throws RangeError for a platform call, a store that keeps no re-wraps, or a key no version of the secret opens.
   */
  async rewrap(): Promise<number> {
    const tenant = this.tenant();
    const ring = await this.keyring();
    const keys = await this.store.list(tenant);
    const wraps = await this.store.wrapsOf(tenant);
    let rewrapped = 0;
    for (const key of keys) {
      const forms = this.formsOf(key, wraps);
      if (forms.some((form) => wrappedByOf(form) === ring.current.label)) continue;
      // one key after the other: each append is its own savepoint on the call's one connection
      // oxlint-disable-next-line no-await-in-loop -- sequential by design, see above
      const bytes = await this.open(ring, tenant, key.id, forms);
      try {
        // oxlint-disable-next-line no-await-in-loop -- sequential by design, see above
        const wrapped = await wrapTenantDataKey(ring.current, tenant, key.id, bytes);
        const wrap: DataKeyWrap = { id: key.id, wrappedBy: ring.current.label, wrapped };
        // oxlint-disable-next-line no-await-in-loop -- sequential by design, see above
        const added = await this.store.addWrap(tenant, wrap);
        if (added) rewrapped += 1;
      } finally {
        bytes.fill(0);
      }
    }
    this.caches().forget(tenant);
    return rewrapped;
  }

  /** The running call's tenant. */
  private tenant(): PublicId<"scp"> {
    const tenant = ACTIVE_TENANT.getStore();
    if (tenant === undefined)
      throw new RangeError(
        "A tenant data key needs a tenant call (withTenant); a platform call has none",
      );
    return tenant;
  }

  /** The cache, built on first use from the configured bounds. */
  private caches(): TenantKeyCache<TenantKeys> {
    this.cache ??= new TenantKeyCache(this.config.cacheSeconds, this.config.cacheTenants);
    return this.cache;
  }

  /** The keyring of the secret's current value, imported again only when the value changed. */
  private keyring(): Promise<TenantRootKeyring> {
    const name = this.config.rootKeysSecret;
    const value = this.secrets.get(name) ?? "";
    if (this.ring?.from !== value) {
      const keys = importTenantRootKeys(value, name);
      this.ring = { from: value, keys };
      // a failed import is never served again: the next call reads the secret afresh
      keys.catch(() => {
        if (this.ring?.keys === keys) this.ring = undefined;
      });
    }
    return this.ring.keys;
  }

  /** The tenant's keys, from the cache or opened from the store, its first key minted when it has none. */
  private keysOf(tenant: PublicId<"scp">): Promise<TenantKeys> {
    return this.caches().get(tenant, async () => {
      const ring = await this.keyring();
      let keys = await this.store.list(tenant);
      if (keys.length === 0) {
        await this.mint(tenant, 1);
        keys = await this.store.list(tenant);
      }
      const wraps = await this.store.wrapsOf(tenant);
      const opened = new Map<string, DataKey>();
      const refused = new Map<string, RangeError>();
      // every key opens on its own: one that does not (an old root version gone) never hides the others
      const results = await Promise.allSettled(
        keys.map((key) => this.open(ring, tenant, key.id, this.formsOf(key, wraps))),
      );
      for (const [index, result] of results.entries()) {
        const id = keys[index]?.id ?? "";
        if (result.status === "fulfilled") opened.set(id, Object.freeze({ id, key: result.value }));
        else
          refused.set(
            id,
            result.reason instanceof RangeError
              ? result.reason
              : new RangeError(`Data key ${id} did not open`),
          );
      }
      return { ids: keys.map((key) => key.id), opened, refused };
    });
  }

  /** Key `id` of a load, or the reason it did not open. */
  private opened(keys: TenantKeys, id: string): DataKey {
    const key = keys.opened.get(id);
    if (key !== undefined) return key;
    throw keys.refused.get(id) ?? new RangeError(`No data key has the id ${id}`);
  }

  /** Every stored form of `key`: its first wrapping, then its re-wraps, oldest first. */
  private formsOf(key: WrappedDataKey, wraps: readonly DataKeyWrap[]): string[] {
    return [key.wrapped, ...wraps.filter((wrap) => wrap.id === key.id).map((wrap) => wrap.wrapped)];
  }

  /**
   * Opens key `id` with the newest root version among its forms that the secret still holds.
   * @throws RangeError naming the id and labels when no form opens.
   */
  private async open(
    ring: TenantRootKeyring,
    tenant: PublicId<"scp">,
    id: string,
    forms: readonly string[],
  ): Promise<Uint8Array<ArrayBuffer>> {
    const held = forms
      .map((form) => ({ form, root: ring.versions.get(wrappedByOf(form) ?? "") }))
      .filter((entry) => entry.root !== undefined)
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array filter built here; toSorted is ES2023 and the base lib is ES2022
      .sort((left, right) => (right.root?.version ?? 0) - (left.root?.version ?? 0));
    const newest = held[0];
    if (newest === undefined) {
      const labels = forms.map((form) => wrappedByOf(form) ?? "an unknown wrapping").join(", ");
      throw new RangeError(
        `Data key ${id} is wrapped only by ${labels}, which the tenant root key secret ${this.config.rootKeysSecret} does not hold`,
      );
    }
    return unwrapTenantDataKey(ring, tenant, id, newest.form);
  }

  /** Mints the tenant's key `k<version>` and stores it wrapped; a concurrent mint of the same version keeps the first. */
  private async mint(tenant: PublicId<"scp">, version: number): Promise<void> {
    const id = `k${version}`;
    const ring = await this.keyring();
    const key = crypto.getRandomValues(new Uint8Array(TENANT_DATA_KEY_WRAP_FORMAT.keyBytes));
    try {
      await this.store.add(tenant, {
        id,
        wrapped: await wrapTenantDataKey(ring.current, tenant, id, key),
      });
    } finally {
      // the stored, wrapped form is the only copy that outlives the mint: the next load opens it from the store
      key.fill(0);
    }
  }
}
