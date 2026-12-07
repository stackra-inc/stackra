/**
 * Stackra file contract:
 * Purpose: `PostgresSuppressionListDriver`, the `postgres` driver of `SuppressionList`: each entry is one row of
 *          `notifications.suppressions`, keyed by the owner, the channel and `suppressionKey`'s address hash.
 * Boundary: implements the port only. It runs in the caller's transaction, so the table's policy sees the session's
 *           tenant (a NULL owner, the platform's, outside one). `add` is an insert that, on a conflict of
 *           `(tenant_id, channel, address_hash)`, takes the new reason and time; the owner is the column's default,
 *           never written here. `find` reads the call's own entry first and the platform's after it (the policy lets
 *           a tenant read both, and the statement names both as well); `remove` names the call's own owner as well, so a tenant never lifts the platform's
 *           entry, and a role that bypasses row-level security still deletes only its own. Raw SQL with every value
 *           bound (ADR 0160). No address is ever stored or logged. `addKey` writes the given key as it is, after
 *           `assertSuppressionKey`, through the same statement as `add`, so both reach the same row.
 * Runtime: node
 * Governing contract: ADR 0239 (2026-11-07 amendment, gap C); ADR 0160; ADR 0134; STA-3543; STA-3554 (`addKey`).
 */
import { Driver } from "@stackra/container";
import type { Database } from "@stackra/database";

import type { NotificationChannel } from "#contracts/enums/notification-channel.enum";
import { SuppressionList } from "#contracts/ports/suppression-list.port";
import type { Suppression } from "#contracts/types/suppression.type";
import type { SuppressionReason } from "#contracts/types/suppression-reason.type";
import { assertSuppressionKey } from "#core/functions/assert-suppression-key.function";
import { suppressionKey } from "#core/functions/suppression-key.function";

/** The table. */
const SUPPRESSIONS = '"notifications"."suppressions"';

/** The call's own rows: its tenant's, or the platform's outside a tenant, as the table's policy writes them. */
const OWN = "tenant_id is not distinct from nullif(current_setting('app.tenant_id', true), '')";

/** The raw-SQL surface of the entity manager this driver uses. */
interface Sql {
  execute: (statement: string, params: readonly unknown[]) => Promise<unknown>;
}

/** A selected entry row. */
type SuppressionRow = {
  readonly channel: string;
  readonly reason: string;
  readonly suppressed_at: Date | string;
  readonly platform: boolean;
};

/**
 * Keeps the suppression list in Postgres, per tenant, with platform entries every tenant honours.
 *
 * @example
 * // generated wiring: { port: SuppressionList, candidates: { postgres: … }, deps: { postgres: [Database] } }
 */
export class PostgresSuppressionListDriver extends Driver(SuppressionList) {
  /** The connected database; its entity manager is the running transaction's. */
  private readonly database: Database;

  /**
   * @param database - the connected database.
   */
  constructor(database: Database) {
    super();
    this.database = database;
  }

  /** Implements `SuppressionList.add`, documented there. */
  async add(
    channel: NotificationChannel,
    address: string,
    reason: SuppressionReason,
  ): Promise<void> {
    await this.upsert(channel, await suppressionKey(channel, address), reason);
  }

  /** Implements `SuppressionList.addKey`, documented there. */
  async addKey(
    channel: NotificationChannel,
    key: string,
    reason: SuppressionReason,
  ): Promise<void> {
    await this.upsert(channel, assertSuppressionKey(key), reason);
  }

  /** Implements `SuppressionList.find`, documented there. */
  async find(channel: NotificationChannel, address: string): Promise<Suppression | null> {
    const hash = await suppressionKey(channel, address);
    const [row] = (await this.sql().execute(
      // raw-sql: the call's own row and the platform's, named as well as enforced by the policy; the own one wins
      `select channel, reason, suppressed_at, tenant_id is null as platform from ${SUPPRESSIONS} ` +
        `where (${OWN} or tenant_id is null) and channel = ? and address_hash = ? ` +
        "order by tenant_id nulls last limit 1",
      [channel, hash],
    )) as readonly SuppressionRow[];
    if (row === undefined) return null;
    return {
      channel: row.channel as NotificationChannel,
      reason: row.reason as SuppressionReason,
      at: new Date(row.suppressed_at).toISOString(),
      platform: row.platform,
    };
  }

  /** Implements `SuppressionList.remove`, documented there. */
  async remove(channel: NotificationChannel, address: string): Promise<boolean> {
    const hash = await suppressionKey(channel, address);
    const rows = (await this.sql().execute(
      // raw-sql: only the call's own owner's entry is lifted, named as well as enforced by the policy
      `delete from ${SUPPRESSIONS} where ${OWN} and channel = ? and address_hash = ? returning address_hash`,
      [channel, hash],
    )) as readonly unknown[];
    return rows.length > 0;
  }

  /** Writes one entry for the call's owner under `hash`; a conflict takes the newest reason and time. */
  private async upsert(
    channel: NotificationChannel,
    hash: string,
    reason: SuppressionReason,
  ): Promise<void> {
    await this.sql().execute(
      // raw-sql: one entry per owner, channel and hash; a repeat takes the newest reason and time
      `insert into ${SUPPRESSIONS} (channel, address_hash, reason, suppressed_at) values (?, ?, ?, now()) ` +
        "on conflict (tenant_id, channel, address_hash) do update " +
        "set reason = excluded.reason, suppressed_at = excluded.suppressed_at",
      [channel, hash, reason],
    );
  }

  /** The running transaction's entity manager, as raw SQL. */
  private sql(): Sql {
    return this.database.em() as unknown as Sql;
  }
}
