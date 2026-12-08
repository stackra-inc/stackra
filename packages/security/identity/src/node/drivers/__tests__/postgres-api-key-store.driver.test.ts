/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresApiKeyStoreDriver`: it is the `ApiKeyStore` driver; a lookup asks the system
 *          function for the id and tenant only and loads the row inside that tenant (a platform key with none),
 *          mapping it to the record; a value that is not a SHA-256 finds nothing without a query; a use goes through
 *          the system recorder; `add` refuses a key's text, a bad id and a record of another tenant before any write,
 *          and writes the tenant from the session; `revoke` reports whether a live key was revoked.
 * Boundary: test only; the database and the isolation are recording fakes, so no SQL runs. Row security and the
 *           system functions are proven in `api-key-store-isolation.int.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decisions 6 and 7.4); ADR 0278 (decision 3).
 */
import { mintPublicId, type PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { isRefusal } from "@stackra/errors";
import { TenantScopeMismatchError } from "@stackra/tenancy";
import type { TenantIsolationService } from "@stackra/tenancy/node";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ApiKeyStore } from "#contracts/ports/api-key-store.port";
import type { ApiKeyRecord } from "#contracts/types/api-key-record.type";
import { PostgresApiKeyStoreDriver } from "#node/drivers/postgres-api-key-store.driver";

const ACME = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const KEY = mintPublicId("key");
const HASH = "a".repeat(64);
const AT = new Date("2026-12-06T10:00:00.000Z");

/** A stored row of `ACME`, as Postgres hands it back. */
const ROW = {
  id: KEY,
  scope_id: ACME,
  key_hash: HASH,
  principal_id: "usr_01j9z3k4m5n6p7q8r9s0t1v2u1",
  scopes: ["orders.read"],
  origins: [],
  mode: "live",
  version_pin: "2026-12-01",
  expires_at: null,
  revoked_at: null,
  last_used_at: "2026-12-05T09:00:00.000Z",
};

/** The driver over a recording database whose statements answer `answers` in turn, in the session of `scope`. */
function setUp(answers: readonly unknown[] = [], scope = "") {
  const queue = [...answers];
  const execute = vi.fn(async (_sql: string, _params: readonly unknown[]) => queue.shift() ?? []);
  const transaction = vi.fn(async (work: () => Promise<unknown>) => work());
  const database = { em: () => ({ execute }), transaction } as unknown as Database;
  const isolation = {
    currentTenant: vi.fn(async () => scope),
    withTenant: vi.fn(async (_actor: unknown, work: () => Promise<unknown>) => work()),
  };
  const driver = new PostgresApiKeyStoreDriver(
    database,
    isolation as unknown as TenantIsolationService,
  );
  return { execute, transaction, isolation, driver };
}

/** A record of `ACME` to add. */
const RECORD: ApiKeyRecord = {
  id: KEY,
  hash: HASH,
  principal: "usr_01j9z3k4m5n6p7q8r9s0t1v2u1" as PublicId,
  scopeId: ACME,
  scopes: ["orders.read"],
  origins: ["https://shop.acme.example"],
  mode: "live",
};

describe(PostgresApiKeyStoreDriver, () => {
  it("is an ApiKeyStore driver", () => {
    expect(setUp().driver).toBeInstanceOf(ApiKeyStore);
  });

  it("locates the key through the system function, then loads it inside its tenant", async () => {
    const { execute, isolation, driver } = setUp([[{ id: KEY, scope_id: ACME }], [ROW]]);
    await expect(driver.findByHash(HASH)).resolves.toEqual({
      id: KEY,
      hash: HASH,
      principal: ROW.principal_id,
      scopeId: ACME,
      scopes: ["orders.read"],
      origins: [],
      mode: "live",
      versionPin: "2026-12-01",
      lastUsedAt: new Date("2026-12-05T09:00:00.000Z"),
    });
    expect(execute.mock.calls[0]).toEqual([
      'select id, tenant_id as scope_id from "identity"."api_key_by_hash"(?)',
      [HASH],
    ]);
    expect(isolation.withTenant).toHaveBeenCalledWith(
      { kind: "service", id: KEY, scopeId: ACME },
      expect.any(Function),
    );
    expect(execute.mock.calls[1]?.[0]).toContain("tenant_id is not distinct from");
    expect(execute.mock.calls[1]?.[1]).toEqual([KEY, HASH]);
  });

  it("loads a platform key in a session with no tenant", async () => {
    const { isolation, driver } = setUp([
      [{ id: KEY, scope_id: null }],
      [{ ...ROW, scope_id: null, scopes: '["a"]', origins: "[]" }],
    ]);
    const record = await driver.findByHash(HASH);
    expect(record?.scopeId).toBeUndefined();
    expect(record?.scopes).toEqual(["a"]);
    expect(isolation.withTenant).toHaveBeenCalledWith(
      { kind: "service", id: KEY },
      expect.any(Function),
    );
  });

  it("answers undefined for an unknown hash, and for a value that is not a SHA-256 without a query", async () => {
    const unknown = setUp([[]]);
    await expect(unknown.driver.findByHash(HASH)).resolves.toBeUndefined();
    expect(unknown.isolation.withTenant).not.toHaveBeenCalled();
    const plain = setUp();
    for (const value of ["stackra_sk_live_abc", "A".repeat(64), "a".repeat(63), ""])
      await expect(plain.driver.findByHash(value)).resolves.toBeUndefined();
    expect(plain.execute).not.toHaveBeenCalled();
  });

  it("records a use through the system recorder, in its own transaction or savepoint", async () => {
    const { execute, transaction, driver } = setUp();
    await driver.recordUse(KEY, AT);
    expect(execute).toHaveBeenCalledWith('select id from "identity"."record_api_key_use"(?, ?)', [
      KEY,
      AT,
    ]);
    // a failed write rolls back only its savepoint, so the caller's transaction is never left aborted
    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it("adds a hashed record with the session's tenant, never the record's", async () => {
    const { execute, driver } = setUp([], ACME);
    await driver.add(RECORD);
    const [sql, params] = execute.mock.calls[0] ?? [];
    expect(sql).toContain("nullif(current_setting('app.tenant_id', true), '')");
    expect(params).toEqual([
      KEY,
      HASH,
      RECORD.principal,
      '["orders.read"]',
      '["https://shop.acme.example"]',
      "live",
      null,
      null,
    ]);
    expect(params).not.toContain(ACME);
  });

  it.each([
    ["the key's text", { hash: "stackra_sk_live_0123456789" }],
    ["an upper-case hash", { hash: "A".repeat(64) }],
    ["an id that is not key_", { id: "usr_01j9z3k4m5n6p7q8r9s0t1v2u1" as PublicId }],
  ])("refuses %s before any write", async (_name, change) => {
    const { execute, driver } = setUp([], ACME);
    await expect(driver.add({ ...RECORD, ...change })).rejects.toThrow(RangeError);
    expect(execute).not.toHaveBeenCalled();
  });

  it("refuses a record of another tenant, or a platform record in a tenant, before any write", async () => {
    const other = setUp([], "scp_01j9z3k4m5n6p7q8r9s0t1v2b2");
    const refused = await other.driver.add(RECORD).catch((error: unknown) => error);
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    const platform = setUp([], ACME);
    const { scopeId: _dropped, ...platformRecord } = RECORD;
    const alsoRefused = await platform.driver.add(platformRecord).catch((error: unknown) => error);
    expect(isRefusal(alsoRefused, TenantScopeMismatchError)).toBe(true);
    expect(other.execute).not.toHaveBeenCalled();
    expect(platform.execute).not.toHaveBeenCalled();
  });

  it("reports whether revoke found a live key", async () => {
    const live = setUp([[{ id: KEY }]], ACME);
    await expect(live.driver.revoke(KEY, AT)).resolves.toBe(true);
    expect(live.execute.mock.calls[0]?.[1]).toEqual([AT, KEY]);
    const none = setUp([[]], ACME);
    await expect(none.driver.revoke(KEY, AT)).resolves.toBe(false);
  });
});
