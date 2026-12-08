/**
 * Stackra file contract:
 * Purpose: the fixture Worker of tenancy's `worker` tier test (`secret-key-provider.worker.test.ts`): a module Worker
 *          that imports `@stackra/tenancy/node` by name, as a generated Workers wiring does once a driver there lists
 *          `worker` in `runtimes` (ADR 0542 decision 5), and answers a few routes through the `secret` KeyProvider
 *          (`SecretKeyProviderDriver`, ADR 0188 amendment of 2026-12-08) over a Cloudflare Secrets Store binding
 *          (`TENANT_ROOT_KEYS`), sealing and opening with `AesGcmFieldCipherDriver`. The test calls it over HTTP on real
 *          workerd, so the bundle, the `./node` entry under `nodejs_compat`, the Secrets Store read, Web Crypto's
 *          AES-GCM key wrapping and the driver's behaviour are all workerd's.
 * Boundary: test only, never shipped (the package's tsdown entries do not reach `__tests__`). Keeps no state of its own
 *           between requests: each request builds a new driver over a memory store seeded with the rows the request
 *           carries and answers the rows after it, so the test plays the shared database and every request is a fresh
 *           instance, as a new isolate would be. The root key is read from the binding on every request; a missing
 *           binding reads as an unset secret. Routes (POST, JSON, every one with `tenant`, `keys` and `wraps`):
 *           - `/boot`: builds the driver only: `{ ok: true }` or `{ refused: <message> }`;
 *           - `/seal` `{ plain }`: `{ sealed, keys, wraps }`;
 *           - `/current`: the tenant's current key id, `{ id }` (opening it from the rows);
 *           - `/key` `{ id }`: opens key `id` from the rows, `{ id }` (or the driver's refusal, which `/open` would
 *             hide behind the cipher's own error);
 *           - `/open` `{ sealed }`: `{ plain }`;
 *           - `/rotate`: rotates the tenant's data key: `{ id, keys, wraps }`;
 *           - `/rewrap`: re-wraps under the current root version: `{ rewrapped, keys, wraps }`.
 *           A refusal (a `RangeError` of the driver) answers `{ refused: <message> }`; anything else is a 500 whose
 *           body is the error's name, message and stack, so the test says why.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 5, 10 and 11); ADR 0188 (amendment of 2026-12-08).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import { AesGcmFieldCipherDriver } from "@stackra/contracts";
import type { PublicId, WrappedDataKey } from "@stackra/contracts";
import { MemoryTenantDataKeyStoreDriver, TenantKeysConfig } from "@stackra/tenancy";
import type { DataKeyWrap } from "@stackra/tenancy/contracts";
import { SecretKeyProviderDriver } from "@stackra/tenancy/node";
import { runAsTenant } from "@stackra/tenancy/testing";

/** The field every sealed value belongs to (the cipher binds it as additional data). */
const CONTEXT = "notes.note.body";

/** The env this fixture reads: the Secrets Store binding of the root key, when the harness binds it. */
interface Env {
  readonly TENANT_ROOT_KEYS?: { get: () => Promise<string> };
}

/** What every route takes: the tenant and the rows the shared store holds. */
interface Rows {
  readonly tenant: PublicId<"scp">;
  readonly keys?: readonly WrappedDataKey[];
  readonly wraps?: readonly DataKeyWrap[];
  readonly plain?: string;
  readonly sealed?: string;
  readonly id?: string;
}

/** The secrets of one request: the root key read from the Secrets Store, under the name the config gives. */
class BindingSecrets extends Driver(SecretStore) {
  /** The root key value, when the binding holds one. */
  private readonly root: string | undefined;

  /**
   * @param root - the root key value read from the binding.
   */
  constructor(root: string | undefined) {
    super();
    this.root = root;
  }

  /** The root key under its configured name; nothing else. */
  get(name: string): string | undefined {
    return name === "STACKRA_TENANT_ROOT_KEYS" ? this.root : undefined;
  }
}

/** The root key from the binding, or nothing when it is unbound or unset (as `resolveWorkerEnv` would refuse). */
async function rootOf(env: Env): Promise<string | undefined> {
  try {
    return await env.TENANT_ROOT_KEYS?.get();
  } catch {
    return undefined;
  }
}

/** A JSON answer. */
const json = (body: unknown): Response =>
  new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

/** A store seeded with the request's rows. */
async function storeOf(rows: Rows): Promise<MemoryTenantDataKeyStoreDriver> {
  const store = new MemoryTenantDataKeyStoreDriver();
  // in order, oldest first, as the shared store lists them
  for (const key of rows.keys ?? [])
    // oxlint-disable-next-line no-await-in-loop -- the rows keep their order
    await store.add(rows.tenant, key);
  for (const wrap of rows.wraps ?? [])
    // oxlint-disable-next-line no-await-in-loop -- the rows keep their order
    await store.addWrap(rows.tenant, wrap);
  return store;
}

/** Runs one route with a fresh driver over the request's rows, answering the rows after it. */
async function route(env: Env, path: string, rows: Rows): Promise<Response> {
  const store = await storeOf(rows);
  const after = async (answer: Record<string, unknown>) =>
    json({
      ...answer,
      keys: await store.list(rows.tenant),
      wraps: await store.wrapsOf(rows.tenant),
    });
  try {
    const keys = new SecretKeyProviderDriver(
      buildConfig(TenantKeysConfig, { values: { driver: "secret" } as never }),
      new BindingSecrets(await rootOf(env)),
      store,
    );
    const cipher = new AesGcmFieldCipherDriver(keys);
    return await runAsTenant(rows.tenant, async () => {
      switch (path) {
        case "/boot":
          return json({ ok: true });
        case "/seal":
          return after({ sealed: await cipher.seal(rows.plain ?? "", CONTEXT) });
        case "/current":
          return json({ id: (await keys.current()).id });
        case "/key":
          return json({ id: (await keys.byId(rows.id ?? "")).id });
        case "/open":
          return json({ plain: await cipher.open(rows.sealed ?? "", CONTEXT) });
        case "/rotate":
          return after({ id: (await keys.rotate()).id });
        case "/rewrap":
          return after({ rewrapped: await keys.rewrap() });
        default:
          return new Response("not found", { status: 404 });
      }
    });
  } catch (error) {
    if (error instanceof RangeError) return json({ refused: error.message });
    // a crash answers 500 with its name and message (test keys only), so the test prints why
    return new Response(
      error instanceof Error
        ? `${error.name}: ${error.message}\n${error.stack ?? ""}`
        : String(error),
      {
        status: 500,
      },
    );
  }
}

export default {
  /** Routes one test request. */
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== "POST") return new Response("not found", { status: 404 });
    return route(env, new URL(request.url).pathname, (await request.json()) as Rows);
  },
};
