/**
 * Stackra file contract:
 * Purpose: unit tests of `SecretKeyProviderDriver` (the `secret` KeyProvider, ADR 0188 amendment of 2026-12-08) over
 *          the memory store and a `SecretStore` holding a root key secret: a tenant's first seal mints `k1` once
 *          (concurrent seals included) and a seal and open round-trips through `AesGcmFieldCipherDriver`; a second,
 *          fresh driver instance (another isolate) opens what the first sealed from the secret and the store alone; a
 *          data key rotation makes `k2` current while `k1` still opens; a root rotation (`r2` added) keeps every key
 *          opening, `rewrap()` re-wraps them under `r2` once, and the old version can then leave the secret; a
 *          wrapped key copied to another tenant never opens there; an unset or malformed root key secret fails when
 *          the driver is built, naming the secret and never a value; a platform call and a store with no re-wraps are
 *          refused; a store that reloads its values brings a new root version in without a new driver.
 * Boundary: test only; the store is the memory driver, the tenant the `ACTIVE_TENANT` storage `withTenant` sets, the
 *           root keys random per run.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0188 (decision 2 and its amendments of 2026-11-09 and 2026-12-08);
 *                     ADR 0173.
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import { AesGcmFieldCipherDriver } from "@stackra/contracts";
import type { PublicId, WrappedDataKey } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { TenantKeysConfig } from "#config/tenant-keys.config";
import { TenantDataKeyStore } from "#contracts/ports/tenant-data-key-store.port";
import { MemoryTenantDataKeyStoreDriver } from "#core/drivers/memory-tenant-data-key-store.driver";
import { encodeBase64url } from "#core/functions/encode-base64url.function";
import { wrappedByOf } from "#core/functions/wrapped-by-of.function";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";
import { SecretKeyProviderDriver } from "#node/drivers/secret-key-provider.driver";

const TENANT_A = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const TENANT_B = "scp_01j9z3k4m5n6p7q8r9s0t1v2b1" as PublicId<"scp">;

/** The field a sealed value belongs to (the cipher binds it as additional data). */
const CONTEXT = "billing.card.number";

/** The default root key secret name. */
const NAME = "STACKRA_TENANT_ROOT_KEYS";

/** One root key version entry with 32 random bytes. */
const version = (label: string): string =>
  `${label}:${encodeBase64url(crypto.getRandomValues(new Uint8Array(32)))}`;

/** A secret store holding the values the test sets, as the Worker's boot env or the engine's runtime secrets would. */
class Secrets extends Driver(SecretStore) {
  /** The values by name. */
  readonly values = new Map<string, string>();

  /** The value of `name`, or undefined. */
  get(name: string): string | undefined {
    return this.values.get(name);
  }
}

/** A store written before re-wraps: it keeps the port's defaults. */
class OldStore extends Driver(TenantDataKeyStore) {
  /** The keys. */
  private readonly inner = new MemoryTenantDataKeyStoreDriver();

  /** The tenant's keys. */
  list(tenantId: PublicId<"scp">): Promise<readonly WrappedDataKey[]> {
    return this.inner.list(tenantId);
  }

  /** Adds a key. */
  add(tenantId: PublicId<"scp">, key: WrappedDataKey): Promise<boolean> {
    return this.inner.add(tenantId, key);
  }
}

/** A config, a secret store holding `root` (nothing for `null`) and a memory store. */
function setup(
  root: string | null = version("r1"),
  store: TenantDataKeyStore = new MemoryTenantDataKeyStoreDriver(),
) {
  const secrets = new Secrets();
  if (root !== null) secrets.values.set(NAME, root);
  const config = buildConfig(TenantKeysConfig, { values: { driver: "secret" } as never });
  const driver = (): SecretKeyProviderDriver => new SecretKeyProviderDriver(config, secrets, store);
  return { keys: driver(), driver, secrets, store, config };
}

/** Runs `work` as `tenant`'s call, as `withTenant` does. */
const as = <T>(tenant: PublicId<"scp">, work: () => Promise<T>): Promise<T> =>
  ACTIVE_TENANT.run(tenant, work);

describe(SecretKeyProviderDriver, () => {
  it("mints a tenant's first key once, wraps it under the root key and round-trips a sealed field", async () => {
    const { keys, store } = setup();
    const [first, second] = await as(TENANT_A, () => Promise.all([keys.current(), keys.current()]));
    expect(first?.id).toBe("k1");
    expect(first?.key).toHaveLength(32);
    expect(second?.key).toEqual(first?.key);
    const held = await store.list(TENANT_A);
    expect(held.map((key) => key.id)).toEqual(["k1"]);
    // stored wrapped, under r1, and never as the raw key
    expect(wrappedByOf(held[0]?.wrapped ?? "")).toBe("r1");
    expect(held[0]?.wrapped).not.toContain(encodeBase64url(first?.key ?? new Uint8Array()));
    const cipher = new AesGcmFieldCipherDriver(keys);
    const sealed = await as(TENANT_A, () => cipher.seal("4111 1111 1111 1111", CONTEXT));
    expect(await as(TENANT_A, () => cipher.open(sealed, CONTEXT))).toBe("4111 1111 1111 1111");
  });

  it("opens in a second, fresh instance (another isolate) what the first sealed, from the secret and the store alone", async () => {
    const { keys, driver } = setup();
    const sealed = await as(TENANT_A, () =>
      new AesGcmFieldCipherDriver(keys).seal("seen in isolate one", CONTEXT),
    );
    const other = driver();
    expect(other).not.toBe(keys);
    expect(await as(TENANT_A, () => new AesGcmFieldCipherDriver(other).open(sealed, CONTEXT))).toBe(
      "seen in isolate one",
    );
    expect(await as(TENANT_A, () => other.current())).toEqual(
      await as(TENANT_A, () => keys.current()),
    );
  });

  it("makes k2 current on a data key rotation while k1 still opens its data", async () => {
    const { keys, driver } = setup();
    const k1 = await as(TENANT_A, () => keys.current());
    const k2 = await as(TENANT_A, () => keys.rotate());
    expect(k2.id).toBe("k2");
    expect(k2.key).not.toEqual(k1.key);
    expect(await as(TENANT_A, () => keys.current())).toEqual(k2);
    expect(await as(TENANT_A, () => driver().byId("k1"))).toEqual(k1);
  });

  it("keeps every key opening through a root rotation, re-wraps them under the new version once, then lets the old one go", async () => {
    const r1 = version("r1");
    const { keys, driver, secrets, store } = setup(r1);
    const k1 = await as(TENANT_A, () => keys.current());
    const k2 = await as(TENANT_A, () => keys.rotate());
    const sealed = await as(TENANT_A, () =>
      new AesGcmFieldCipherDriver(keys).seal("before the rotation", CONTEXT),
    );
    // the rotation: r2 joins the secret (in any order) and a new deploy builds new drivers
    const r2 = version("r2");
    secrets.values.set(NAME, `${r1}, ${r2}`);
    const rotated = driver();
    expect(await as(TENANT_A, () => rotated.byId("k1"))).toEqual(k1);
    // a new data key is wrapped by the current, highest version
    const k3 = await as(TENANT_A, () => rotated.rotate());
    expect(wrappedByOf((await store.list(TENANT_A)).at(-1)?.wrapped ?? "")).toBe("r2");
    // the sweep re-wraps k1 and k2 (k3 is already under r2), and a second sweep finds nothing left
    expect(await as(TENANT_A, () => rotated.pending())).toBe(2);
    expect(await as(TENANT_A, () => rotated.rewrap())).toBe(2);
    expect(await as(TENANT_A, () => rotated.pending())).toBe(0);
    expect(await as(TENANT_A, () => rotated.rewrap())).toBe(0);
    expect((await store.wrapsOf(TENANT_A)).map((wrap) => [wrap.id, wrap.wrappedBy])).toEqual([
      ["k1", "r2"],
      ["k2", "r2"],
    ]);
    // the key rows are untouched: the store stays append-only
    expect((await store.list(TENANT_A)).map((key) => wrappedByOf(key.wrapped))).toEqual([
      "r1",
      "r1",
      "r2",
    ]);
    // r1 leaves the secret: every key still opens, from its r2 wrapping
    secrets.values.set(NAME, r2);
    const after = driver();
    expect(await as(TENANT_A, () => after.byId("k1"))).toEqual(k1);
    expect(await as(TENANT_A, () => after.byId("k2"))).toEqual(k2);
    expect(await as(TENANT_A, () => after.current())).toEqual(k3);
    expect(await as(TENANT_A, () => new AesGcmFieldCipherDriver(after).open(sealed, CONTEXT))).toBe(
      "before the rotation",
    );
  });

  it("names the missing root version when a key was not re-wrapped before the old version left", async () => {
    const r1 = version("r1");
    const { keys, driver, secrets } = setup(r1);
    await as(TENANT_A, () => keys.current());
    secrets.values.set(NAME, version("r2"));
    const refused = await as(TENANT_A, () => driver().byId("k1")).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(RangeError);
    expect((refused as Error).message).toBe(
      `Data key k1 is wrapped only by r1, which the tenant root key secret ${NAME} does not hold`,
    );
    expect((refused as Error).message).not.toContain(r1.slice(3));
  });

  it("gives each tenant its own key, and never opens a key copied to another tenant", async () => {
    const { keys, driver, store } = setup();
    const a = await as(TENANT_A, () => keys.current());
    const b = await as(TENANT_B, () => keys.current());
    expect(b.id).toBe("k1");
    expect(b.key).not.toEqual(a.key);
    // a tenant B row carrying tenant A's wrapped k1, under B's next id: the additional data refuses it
    const [stolen] = await store.list(TENANT_A);
    await store.add(TENANT_B, { id: "k2", wrapped: stolen?.wrapped ?? "" });
    const refused = await as(TENANT_B, () => driver().byId("k2")).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(RangeError);
    expect((refused as Error).message).toBe(
      "Data key k2 does not unwrap under root key r1 for this tenant: it was changed, or copied from another tenant or key",
    );
  });

  it("fails when built with an unset, blank or malformed root key secret, naming the secret and never a value", () => {
    expect(() => setup(null).keys).toThrow(
      `The tenant root key secret ${NAME} is not set: the secret KeyProvider driver has no root key to wrap tenant data keys with`,
    );
    expect(() => setup(" , ").keys).toThrow(/is not set/);
    const short = `r1:${encodeBase64url(new Uint8Array(16).fill(7))}`;
    // the whole value is checked when the driver is built, not at the first seal
    expect(() => setup(short).keys).toThrow(
      `Root key r1 of the tenant root key secret ${NAME} is not 32 bytes of base64url`,
    );
    let message = "";
    try {
      setup(short);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).not.toContain(short.slice(3));
    expect(
      () =>
        setup(`r1:${encodeBase64url(new Uint8Array(32))},r1:${encodeBase64url(new Uint8Array(32))}`)
          .keys,
    ).toThrow(`The tenant root key secret ${NAME} lists r1 twice`);
  });

  it("keeps no copy of the root key value: a serialisation of the driver shows none", async () => {
    const r1 = version("r1");
    const { keys } = setup(r1);
    await as(TENANT_A, () => keys.current());
    // the test's secret store holds its values in a Map, which serialises empty: what shows is the driver's own state
    expect(JSON.stringify(keys)).not.toContain(r1.slice(3));
    expect(JSON.stringify(keys)).toContain('"digest"');
  });

  it("opens a key a newer isolate minted, reloading the tenant once", async () => {
    const { keys, driver } = setup();
    await as(TENANT_A, () => keys.current());
    const k2 = await as(TENANT_A, () => driver().rotate());
    // this instance's cache holds k1 only: byId("k2") reloads once and opens it
    expect(await as(TENANT_A, () => keys.byId("k2"))).toEqual(k2);
    await expect(as(TENANT_A, () => keys.byId("k9"))).rejects.toThrow("No data key has the id k9");
  });

  it("falls back to an older wrapping when a newer one does not open, and keeps the key pending", async () => {
    const r1 = version("r1");
    const { keys, driver, secrets, store } = setup(r1);
    const k1 = await as(TENANT_A, () => keys.current());
    secrets.values.set(NAME, `${r1},${version("r2")}`);
    // a planted r2 re-wrap that does not open (a restore mix-up, a bug, a hostile insert)
    await store.addWrap(TENANT_A, {
      id: "k1",
      wrappedBy: "r2",
      wrapped: "sk1.r2.AAAAAAAAAAAAAAAA.AAAA",
    });
    expect(await as(TENANT_A, () => driver().byId("k1"))).toEqual(k1);
    expect(await as(TENANT_A, () => driver().pending())).toBe(1);
    // the sweep cannot add a second r2 wrapping of k1, so the key stays pending: r1 must not be removed
    expect(await as(TENANT_A, () => driver().rewrap())).toBe(0);
    expect(await as(TENANT_A, () => driver().pending())).toBe(1);
  });

  it("re-wraps every key it can and then names the keys no version opens", async () => {
    const r1 = version("r1");
    const { keys, driver, secrets, store } = setup(r1);
    await as(TENANT_A, () => keys.current());
    await store.add(TENANT_A, { id: "k2", wrapped: "sk1.r1.AAAAAAAAAAAAAAAA.AAAA" });
    secrets.values.set(NAME, `${r1},${version("r2")}`);
    expect(await as(TENANT_A, () => driver().pending())).toBe(2);
    await expect(as(TENANT_A, () => driver().rewrap())).rejects.toThrow(
      `Data keys k2 open under no root key version of ${NAME}; 1 other key(s) were re-wrapped`,
    );
    expect(await as(TENANT_A, () => driver().pending())).toBe(1);
  });

  it("reads the root key secret the config names", async () => {
    const secrets = new Secrets();
    secrets.values.set("ACME_ROOT_KEYS", version("r1"));
    const config = buildConfig(TenantKeysConfig, {
      values: { driver: "secret", rootKeysSecret: "ACME_ROOT_KEYS" } as never,
    });
    const keys = new SecretKeyProviderDriver(config, secrets, new MemoryTenantDataKeyStoreDriver());
    expect((await as(TENANT_A, () => keys.current())).id).toBe("k1");
  });

  it("brings a new root version in when the bound store reloads its value, without a new driver", async () => {
    const r1 = version("r1");
    const { keys, secrets, store } = setup(r1);
    await as(TENANT_A, () => keys.current());
    secrets.values.set(NAME, `${version("r2")},${r1}`);
    await as(TENANT_A, () => keys.rotate());
    expect((await store.list(TENANT_A)).map((key) => wrappedByOf(key.wrapped))).toEqual([
      "r1",
      "r2",
    ]);
  });

  it("refuses a platform call, and a re-wrap into a store that keeps no re-wraps", async () => {
    const { keys } = setup();
    await expect(keys.current()).rejects.toThrow(/needs a tenant call/);
    const r1 = version("r1");
    const old = setup(r1, new OldStore());
    await as(TENANT_A, () => old.keys.current());
    old.secrets.values.set(NAME, `${r1},${version("r2")}`);
    await expect(as(TENANT_A, () => old.driver().rewrap())).rejects.toThrow(
      "This TenantDataKeyStore keeps no re-wraps: keep the older root key version until it does",
    );
    // with nothing to re-wrap, the old store is never asked
    expect(await as(TENANT_B, () => old.driver().rewrap())).toBe(0);
  });
});
