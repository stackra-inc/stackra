/**
 * Stackra file contract:
 * Purpose: `SecretKeyProviderDriver`, the `secret` driver of @stackra/contracts' `KeyProvider` (ADR 0188 decision 2,
 *          amendment of 2026-12-08): a root key held as a secret (on Cloudflare Workers, in the Secrets Store) wraps
 *          each tenant's data keys with Web Crypto (AES-256-GCM key wrapping, the tenant, key id and root version as
 *          additional data). One instance serves every tenant: it reads the running call's tenant, lists that tenant's
 *          wrapped keys and re-wraps from `TenantDataKeyStore`, mints the first key on the tenant's first seal, and opens
 *          each key with the newest root version that still opens one of its wrappings. `rotate()` adds the tenant's
 *          next data key. After a root rotation, `rewrap()` re-wraps the tenant's keys under the current root version
 *          and `pending()` counts the keys that would not open without the older versions, so an operator removes an
 *          older version only once every tenant reports none pending.
 * Boundary: a container driver over `TenantKeysConfig` (the secret's name and the cache bounds), the bound
 *           `SecretStore` (@stackra/config, read by name, never listed) and `TenantDataKeyStore`. It keeps no state an
 *           isolate needs to open data beyond a cache: every key opens in any instance from the root key secret and
 *           the store alone, so data one Worker isolate sealed another opens. The whole root key secret is checked
 *           when the driver is built (`parseTenantRootKeys`), so an unset or malformed secret fails the first resolve
 *           with a `RangeError` that names the secret, never a value; it is read again on each cache load, so a store
 *           that reloads its values brings a rotated root key in without a restart. The secret's value is held only as
 *           a SHA-256 digest (to see that it changed) and as non-extractable `CryptoKey`s, so no serialisation of the
 *           driver shows it (the bound secret store keeps its own value, as it does for every secret). Opened keys are cached per tenant for `cacheSeconds` and
 *           in at most `cacheTenants` tenants (`TenantKeyCache`), never logged; a key id the cache does not know (one
 *           another isolate minted since) reloads the tenant once. A platform call (no tenant) is refused. Ids `k1`,
 *           `k2`, …: `current()` is the newest, `byId()` opens every older one, and none is retired while the tenant
 *           exists. Reads only `sk1` wrappings: a tenant whose keys the `kms` driver wrapped stays on `kms` until its
 *           keys are migrated. Lists `worker` in `runtimes` (ADR 0542 decision 5): it imports nothing workerd cannot run
 *           under `nodejs_compat` (Web Crypto, and `AsyncLocalStorage` for the call's tenant) and reaches storage only
 *           through ports.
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
import { encodeBase64url } from "#core/functions/encode-base64url.function";
import { importTenantRootKeys } from "#core/functions/import-tenant-root-keys.function";
import { parseTenantRootKeys } from "#core/functions/parse-tenant-root-keys.function";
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

/** The SHA-256 of `value`, base64url: what the driver compares to see that the secret changed. */
async function digestOf(value: string): Promise<string> {
  return encodeBase64url(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))),
  );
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

  /** The keyring last imported, with the digest of the secret value it came from (never the value). */
  private ring: { readonly digest: string; readonly keys: TenantRootKeyring } | undefined;

  /**
   * Reads and checks the whole root key secret, so an unset or malformed one fails here, at the first resolve.
   *
   * @param config - the root key secret's name (`rootKeysSecret`) and the cache bounds.
   * @param secrets - the runtime's secret store (on Workers, the Secrets Store values the boot read).
   * @param store - where each tenant's wrapped keys live.
   * @throws RangeError when the root key secret is unset, blank or not `r<version>:<32 bytes, base64url>` versions.
   */
  constructor(config: TenantKeysConfig, secrets: SecretStore, store: TenantDataKeyStore) {
    super();
    this.config = config;
    this.secrets = secrets;
    this.store = store;
    // the synchronous part of the import: a missing binding or a malformed value is a boot error, not a first-seal one
    for (const { bytes } of parseTenantRootKeys(
      this.secrets.get(this.config.rootKeysSecret),
      this.config.rootKeysSecret,
    ))
      bytes.fill(0);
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
   * The running tenant's key `id`, for data sealed before a rotation. An id this instance's cache does not know (a
   * key another isolate minted since the cache was filled) reloads the tenant once.
   * @throws RangeError for a platform call, an id the tenant has no key for, or a key that does not open.
   */
  async byId(id: string): Promise<DataKey> {
    const tenant = this.tenant();
    let keys = await this.keysOf(tenant);
    if (!keys.ids.includes(id)) {
      this.caches().forget(tenant);
      keys = await this.keysOf(tenant);
    }
    return this.opened(keys, id);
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
   * Re-wraps the running tenant's keys under the current root version. Each key with no wrapping by the current
   * version that opens is opened with an older version, wrapped again, checked to open, and appended to the store
   * (`addWrap`). A key that does not open is skipped and reported at the end, after every other key was re-wrapped.
   * Run it for every tenant after a root rotation has reached every isolate, then check `pending()`.
   *
   * @returns how many keys this call re-wrapped (0 when every key already has a current wrapping that opens).
   * @throws RangeError for a platform call or a store that keeps no re-wraps, and, after the others, naming every key
   *         no version of the secret opens.
   */
  async rewrap(): Promise<number> {
    const tenant = this.tenant();
    const ring = await this.keyring();
    const keys = await this.store.list(tenant);
    const wraps = await this.store.wrapsOf(tenant);
    let rewrapped = 0;
    const failed: string[] = [];
    // one key after the other: each append is its own savepoint on the call's one connection
    for (const key of keys) {
      const forms = this.formsOf(key, wraps);
      // oxlint-disable-next-line no-await-in-loop -- sequential by design, see above
      if (await this.opensUnder(ring, tenant, key.id, forms, ring.current.label)) continue;
      let bytes: Uint8Array<ArrayBuffer>;
      try {
        // oxlint-disable-next-line no-await-in-loop -- sequential by design, see above
        bytes = await this.open(ring, tenant, key.id, forms);
      } catch {
        failed.push(key.id);
        continue;
      }
      try {
        // oxlint-disable-next-line no-await-in-loop -- sequential by design, see above
        const wrapped = await wrapTenantDataKey(ring.current, tenant, key.id, bytes);
        // the new wrapping must open before it is stored, so a sweep never records one that does not
        // oxlint-disable-next-line no-await-in-loop -- sequential by design, see above
        const check = await unwrapTenantDataKey(ring, tenant, key.id, wrapped);
        const same = check.every((byte, index) => byte === bytes[index]);
        check.fill(0);
        if (!same) throw new RangeError(`Data key ${key.id} did not re-wrap`);
        const wrap: DataKeyWrap = { id: key.id, wrappedBy: ring.current.label, wrapped };
        // oxlint-disable-next-line no-await-in-loop -- sequential by design, see above
        const added = await this.store.addWrap(tenant, wrap);
        if (added) rewrapped += 1;
      } finally {
        bytes.fill(0);
      }
    }
    this.caches().forget(tenant);
    if (failed.length > 0)
      throw new RangeError(
        `Data keys ${failed.join(", ")} open under no root key version of ${this.config.rootKeysSecret}; ${rewrapped} other key(s) were re-wrapped`,
      );
    return rewrapped;
  }

  /**
   * How many of the running tenant's keys have no wrapping by the current root version that opens: the keys that
   * would stop opening if every older version left the secret. An older version may be removed only when every
   * tenant answers 0 after the rotation reached every isolate.
   * @throws RangeError for a platform call, or an unset or malformed root key secret.
   */
  async pending(): Promise<number> {
    const tenant = this.tenant();
    const ring = await this.keyring();
    const keys = await this.store.list(tenant);
    const wraps = await this.store.wrapsOf(tenant);
    const open = await Promise.all(
      keys.map((key) =>
        this.opensUnder(ring, tenant, key.id, this.formsOf(key, wraps), ring.current.label),
      ),
    );
    return open.filter((opens) => !opens).length;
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
  private async keyring(): Promise<TenantRootKeyring> {
    const name = this.config.rootKeysSecret;
    const value = this.secrets.get(name);
    const digest = await digestOf(value ?? "");
    if (this.ring?.digest !== digest)
      this.ring = { digest, keys: await importTenantRootKeys(value, name) };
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

  /** Whether one of `forms` wrapped by root version `label` opens. */
  private async opensUnder(
    ring: TenantRootKeyring,
    tenant: PublicId<"scp">,
    id: string,
    forms: readonly string[],
    label: string,
  ): Promise<boolean> {
    for (const form of forms.filter((one) => wrappedByOf(one) === label))
      try {
        // oxlint-disable-next-line no-await-in-loop -- the first that opens answers
        (await unwrapTenantDataKey(ring, tenant, id, form)).fill(0);
        return true;
      } catch {
        // a wrapping that does not open counts for nothing: try the next
      }
    return false;
  }

  /**
   * Opens key `id` with the newest root version among its forms that the secret holds, falling back to an older one
   * when a newer wrapping does not open, so one bad wrapping never locks a key another wrapping still opens.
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
    if (held.length === 0) {
      const labels = forms.map((form) => wrappedByOf(form) ?? "an unknown wrapping").join(", ");
      throw new RangeError(
        `Data key ${id} is wrapped only by ${labels}, which the tenant root key secret ${this.config.rootKeysSecret} does not hold`,
      );
    }
    let first: unknown;
    for (const { form } of held)
      try {
        // oxlint-disable-next-line no-await-in-loop -- newest first: the first that opens answers
        return await unwrapTenantDataKey(ring, tenant, id, form);
      } catch (error) {
        first ??= error;
      }
    throw first instanceof RangeError ? first : new RangeError(`Data key ${id} did not open`);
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
