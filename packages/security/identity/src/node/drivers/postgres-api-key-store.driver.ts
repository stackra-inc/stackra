/**
 * Stackra file contract:
 * Purpose: `PostgresApiKeyStoreDriver`, the `postgres` driver of `ApiKeyStore`: each issued key is one row of
 *          `identity.api_keys` (migration `identity.0003`), holding the SHA-256 of the key and never the key. It finds a
 *          presented key's record by hash, records its last use, and, for the issuing service, adds a hashed record
 *          and revokes one.
 * Boundary: a lookup by hash runs before the key's tenant is known, so it asks the system function `api_key_by_hash`
 *           for the id and tenant id only, then loads the row inside that tenant (`TenantIsolationService.withTenant`),
 *           where the table's forced policy holds; the use is recorded through `record_api_key_use`, which only moves
 *           `last_used_at` forward, in a savepoint so a failed write never aborts the caller's transaction. A value
 *           that is not 64 lowercase hex characters is never a hash: the lookup answers `undefined` without a query,
 *           and `add` refuses it before any write, so a key's text cannot be stored (the table's check constraint
 *           refuses it too). Writes act on the running call's tenant only: a record naming
 *           another tenant is refused (`tenant_scope_mismatch`) before any write, the tenant column is the session's
 *           (`app.tenant_id`), never input, and every statement names the partition as well as the policy enforcing
 *           it. Raw SQL with every value bound (ADR 0160). Keys and hashes are never logged.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 6 and 7.4); ADR 0278 (decision 3: only the hash is stored); ADR 0410
 *                     (STA-835, STA-1264); ADR 0239 (gaps A and C); ADR 0160; ADR 0263.
 */
import { Driver } from "@stackra/container";
import { ActorKind, Enum, isPublicId } from "@stackra/contracts";
import type { PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { TenantScopeMismatchError } from "@stackra/tenancy";
import type { TenantIsolationService } from "@stackra/tenancy/node";

import { ApiKeyMode } from "#contracts/enums/api-key-mode.enum";
import { ApiKeyStore } from "#contracts/ports/api-key-store.port";
import type { ApiKeyRecord } from "#contracts/types/api-key-record.type";

/** The table. */
const KEYS = '"identity"."api_keys"';

/** The session's partition, as the table's policy reads it: its tenant, or null outside one. */
const SCOPE = "nullif(current_setting('app.tenant_id', true), '')";

/** The columns read back. */
const COLUMNS =
  "id, tenant_id as scope_id, key_hash, principal_id, scopes, origins, mode, version_pin, expires_at, revoked_at, last_used_at";

/** A SHA-256 as `hashApiKey` writes it. */
const HASH = /^[0-9a-f]{64}$/;

/** The raw-SQL surface of the entity manager this driver uses. */
interface Sql {
  execute: (statement: string, params: readonly unknown[]) => Promise<unknown>;
}

/** What a system function answers: the row's id and its tenant (as `scope_id`), null for a platform key. */
type Located = { readonly id: string; readonly scope_id: string | null };

/** A selected row. */
type KeyRow = {
  readonly id: string;
  readonly scope_id: string | null;
  readonly key_hash: string;
  readonly principal_id: string;
  readonly scopes: readonly string[] | string;
  readonly origins: readonly string[] | string;
  readonly mode: string | null;
  readonly version_pin: string | null;
  readonly expires_at: Date | string | null;
  readonly revoked_at: Date | string | null;
  readonly last_used_at: Date | string | null;
};

/** A jsonb list, parsed when the connection hands it back as text. */
const listOf = (value: readonly string[] | string): readonly string[] =>
  typeof value === "string" ? (JSON.parse(value) as string[]) : [...value];

/** A row as the port's record; absent columns stay absent, as the memory driver keeps them. */
const recordOf = (row: KeyRow): ApiKeyRecord =>
  Object.freeze({
    id: row.id as PublicId,
    hash: row.key_hash,
    principal: row.principal_id as PublicId,
    ...(row.scope_id === null ? {} : { scopeId: row.scope_id as PublicId }),
    scopes: listOf(row.scopes),
    origins: listOf(row.origins),
    ...(row.mode === null ? {} : { mode: row.mode as ApiKeyMode }),
    ...(row.version_pin === null ? {} : { versionPin: row.version_pin }),
    ...(row.expires_at === null ? {} : { expiresAt: new Date(row.expires_at) }),
    ...(row.revoked_at === null ? {} : { revokedAt: new Date(row.revoked_at) }),
    ...(row.last_used_at === null ? {} : { lastUsedAt: new Date(row.last_used_at) }),
  });

/**
 * Keeps issued API keys' hashes in Postgres.
 *
 * @example
 * // generated wiring: { port: ApiKeyStore, candidates: { postgres: … }, deps: { postgres: [Database, TenantIsolationService] } }
 * const record = await keys.findByHash(await hashApiKey(header));
 */
export class PostgresApiKeyStoreDriver extends Driver(ApiKeyStore) {
  /** The connected database; its entity manager is the running transaction's. */
  private readonly database: Database;

  /** Runs the row's load in the key's tenant and tells the running call's tenant. */
  private readonly isolation: TenantIsolationService;

  /**
   * @param database - the connected database.
   * @param isolation - the tenant isolation over the same database.
   */
  constructor(database: Database, isolation: TenantIsolationService) {
    super();
    this.database = database;
    this.isolation = isolation;
  }

  /** Implements `ApiKeyStore.findByHash`, documented there; a value that is not a SHA-256 finds nothing. */
  async findByHash(hash: string): Promise<ApiKeyRecord | undefined> {
    if (!HASH.test(hash)) return undefined;
    const [located] = (await this.sql().execute(
      // raw-sql: the system lookup answers the id and tenant only (ADR 0239 gap A)
      'select id, tenant_id as scope_id from "identity"."api_key_by_hash"(?)',
      [hash],
    )) as readonly Located[];
    if (located === undefined) return undefined;
    const [row] = await this.isolation.withTenant(
      {
        kind: ActorKind.Service,
        id: located.id as PublicId,
        ...(located.scope_id === null ? {} : { scopeId: located.scope_id as PublicId }),
      },
      async () =>
        (await this.sql().execute(
          // raw-sql: the row in its own tenant, named as well as enforced by the policy
          `select ${COLUMNS} from ${KEYS} where tenant_id is not distinct from ${SCOPE} and id = ? and key_hash = ?`,
          [located.id, hash],
        )) as readonly KeyRow[],
    );
    return row === undefined ? undefined : recordOf(row);
  }

  /**
   * Implements `ApiKeyStore.recordUse`, documented there: moves `lastUsedAt` forward, never back; an unknown id is
   * ignored. The write runs in its own transaction, a savepoint inside the caller's: the verifier swallows a failed
   * use record, and a failed statement must not leave the caller's transaction aborted (a read-only one refuses the
   * write, for one).
   */
  override async recordUse(id: PublicId, at: Date): Promise<void> {
    await this.database.transaction(async () => {
      await this.sql().execute(
        // raw-sql: the system recorder writes last_used_at only (ADR 0239 gap A)
        'select id from "identity"."record_api_key_use"(?, ?)',
        [id, at],
      );
    });
  }

  /**
   * Keeps an issued key's record in the running call's tenant (none for a platform key). The issuing service calls it
   * with the SHA-256 it computed (`hashApiKey`); the key itself never reaches the store.
   *
   * @throws RangeError when `record.hash` is not 64 lowercase hex characters (a key's text, for one) or the id is not
   *         a `key_` public id; nothing is written.
   * @throws TenantScopeMismatchError when `record.scopeId` is not the running call's tenant; nothing is written.
   */
  async add(record: ApiKeyRecord): Promise<void> {
    if (!HASH.test(record.hash))
      throw new RangeError("Only the SHA-256 of a key is stored: 64 lowercase hex characters");
    if (!isPublicId(record.id, "key")) throw new RangeError("An API key's id is a key_ public id");
    if (record.mode !== undefined && !Enum.values(ApiKeyMode).includes(record.mode))
      throw new RangeError("An API key's mode is test or live");
    await this.refuseOtherScope(record.scopeId);
    await this.sql().execute(
      // raw-sql: the tenant is the session's, never the record's
      `insert into ${KEYS} (id, tenant_id, key_hash, principal_id, scopes, origins, mode, version_pin, expires_at) ` +
        `values (?, ${SCOPE}, ?, ?, ?::jsonb, ?::jsonb, ?, ?, ?)`,
      [
        record.id,
        record.hash,
        record.principal,
        JSON.stringify(record.scopes),
        JSON.stringify(record.origins),
        record.mode ?? null,
        record.versionPin ?? null,
        record.expiresAt ?? null,
      ],
    );
  }

  /**
   * Revokes key `id` at `at` when the running call's tenant sees it live.
   *
   * @returns whether a live key was revoked; another tenant's key, an unknown one or a revoked one is `false`.
   */
  async revoke(id: PublicId, at: Date): Promise<boolean> {
    const rows = (await this.sql().execute(
      // raw-sql: a live key of the session's partition, named as well as enforced by the policy
      `update ${KEYS} set revoked_at = ?, updated_at = now() where tenant_id is not distinct from ${SCOPE} ` +
        "and id = ? and revoked_at is null returning id",
      [at, id],
    )) as readonly unknown[];
    return rows.length > 0;
  }

  /** Refuses `scopeId` unless it is the running call's tenant (both absent for a platform call). */
  private async refuseOtherScope(scopeId: PublicId | undefined): Promise<void> {
    if ((scopeId ?? "") !== (await this.isolation.currentTenant()))
      throw TenantScopeMismatchError.create();
  }

  /** The running transaction's entity manager, as raw SQL. */
  private sql(): Sql {
    return this.database.em() as unknown as Sql;
  }
}
