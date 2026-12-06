/**
 * Stackra file contract:
 * Purpose: `PostgresOutboxDriver`, the server's `OutboxDriver`: messages are rows of `outbox.messages`, written in the
 *          caller's transaction with the transaction's scope and tenant, claimed for the relay oldest first across
 *          tenants, loaded and deleted once delivered, counted, rescheduled or dead-lettered when a delivery fails in
 *          their tenant's isolation, claimed for the prune once long dead, and found and rewritten by an erased
 *          subject's id (stackra-275).
 * Boundary: raw SQL on the running context's entity manager, one statement per method, every value a bound parameter
 *           and every result row read through zod. The table is tenant-owned in the platform form (`outbox.0006`): a
 *           claim goes through the system functions `outbox.claim_due_messages` and `outbox.claim_dead_messages`, which
 *           return ids, tenants and due times only; every other statement runs under the caller's row-level security,
 *           so a message is read or changed only in its tenant's isolation (a platform message in the platform's).
 *           `tenant_id` is never written here: its default takes the call's `app.tenant_id`. Payload, metadata and
 *           last error are `jsonb`; the scope path is `ltree`, read back as text.
 *           It also runs on the Workers target (`runtimes: ["node", "worker"]`, ADR 0542): it imports nothing Node-only
 *           and reaches Postgres only through the `Database` port, which Workers binds to the `hyperdrive` driver.
 * Runtime: node
 * Governing contract: ADR 0078 (decision 4); ADR 0239 (2026-11-07 amendment, gaps A and C); ADR 0160 (raw SQL is parameterised and typed with zod); ADR 0142 (drivers
 *                     behind ports); ADR 0294 (decision 16).
 */
import { Driver } from "@stackra/container";
import { Enum } from "@stackra/contracts";
import type { PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { z } from "zod";

import { MessageKind, OutboxDriver } from "#contracts/index";
import type { OutboxClaim, OutboxError, OutboxMessage } from "#contracts/index";
import { holdsValue } from "#core/functions/holds-value.function";
import { STORED_MESSAGE_COLUMNS } from "#node/constants/stored-message-columns.constant";
import { insertMessages } from "#node/functions/insert-messages.function";
import { scopeOfRow } from "#node/functions/scope-of-row.function";

/** The message table, in the package's schema. */
const TABLE = '"outbox"."messages"';

/** The columns a message is read from. */
const COLUMNS =
  "id, kind, type, data, meta, occurred_at, scope_id, scope_path::text as scope_path, attempts, available_at, " +
  "last_error, dead_at";

/** One row of `outbox.messages`. */
const ROW = z.object({
  id: z.string().startsWith("evt_"),
  kind: z.enum(Enum.values(MessageKind) as [MessageKind, ...MessageKind[]]),
  type: z.string(),
  data: z.unknown(),
  ...STORED_MESSAGE_COLUMNS,
  attempts: z.number().int(),
  available_at: z.coerce.date(),
  last_error: z.object({ code: z.string(), message: z.string() }).nullable(),
  dead_at: z.coerce.date().nullable(),
});

/** Rows of `outbox.messages`. */
const ROWS = z.array(ROW);

/** Rows of a claim function. */
const CLAIMS = z.array(
  z.object({
    id: z.string().startsWith("evt_"),
    tenant_id: z.string().nullable(),
    available_at: z.coerce.date(),
  }),
);

/** The claims of `rows`, a claim function's result. */
function claimsOf(rows: unknown): readonly OutboxClaim[] {
  return CLAIMS.parse(rows).map((row) =>
    Object.freeze({
      id: row.id as PublicId<"evt">,
      ...(row.tenant_id === null ? {} : { ownerId: row.tenant_id as PublicId<"scp"> }),
      availableAt: row.available_at,
    }),
  );
}

/** The message of one row. */
function messageOf(row: z.infer<typeof ROW>): OutboxMessage {
  return Object.freeze({
    id: row.id as PublicId<"evt">,
    kind: row.kind,
    type: row.type,
    data: row.data,
    meta: row.meta as OutboxMessage["meta"],
    occurredAt: row.occurred_at,
    ...scopeOfRow(row),
    attempts: row.attempts,
    availableAt: row.available_at,
    ...(row.last_error === null ? {} : { lastError: row.last_error }),
    ...(row.dead_at === null ? {} : { deadAt: row.dead_at }),
  });
}

/**
 * Keeps outbox messages in Postgres.
 *
 * @example
 * // generated wiring: { port: OutboxDriver, selectedBy: "config:outbox.driver", candidates: { postgres: … } }
 */
export class PostgresOutboxDriver extends Driver(OutboxDriver, {
  // Worker-safe (ADR 0542 decision 5): no Node-only import; Postgres through the `Database` port only.
  runtimes: ["node", "worker"],
}) {
  /** The connected database. */
  private readonly database: Database;

  /**
   * @param database - the connected database whose running transaction each statement joins.
   */
  constructor(database: Database) {
    super();
    this.database = database;
  }

  /** Implements `OutboxDriver.write`, documented there. */
  write(messages: readonly OutboxMessage[]): Promise<void> {
    return insertMessages(this.database.em(), messages);
  }

  /** Implements `OutboxDriver.claim`, documented there. */
  async claim(now: Date, limit: number): Promise<readonly OutboxClaim[]> {
    // raw-sql: the system function claims across tenants (ids, tenants, due times), which no tenant session may read
    return claimsOf(
      await this.database
        .em()
        .execute(
          "select id, tenant_id, available_at from outbox.claim_due_messages(?::timestamptz, ?::integer)",
          [now, limit],
        ),
    );
  }

  /** Implements `OutboxDriver.load`, documented there. */
  async load(id: PublicId<"evt">): Promise<OutboxMessage | undefined> {
    // raw-sql: the outbox has no model; one parameterised read under the caller's row-level security
    const [row] = ROWS.parse(
      await this.database.em().execute(`select ${COLUMNS} from ${TABLE} where id = ?`, [id]),
    );
    return row === undefined ? undefined : messageOf(row);
  }

  /** Implements `OutboxDriver.remove`, documented there. */
  async remove(id: PublicId<"evt">): Promise<void> {
    // raw-sql: the outbox has no model; one parameterised delete
    await this.database.em().execute(`delete from ${TABLE} where id = ?`, [id]);
  }

  /** Implements `OutboxDriver.retry`, documented there. */
  async retry(id: PublicId<"evt">, availableAt: Date, error: OutboxError): Promise<void> {
    // raw-sql: the outbox has no model; one parameterised update per outcome
    await this.database
      .em()
      .execute(
        `update ${TABLE} set attempts = attempts + 1, available_at = ?, last_error = ?::jsonb where id = ?`,
        [availableAt, JSON.stringify(error), id],
      );
  }

  /** Implements `OutboxDriver.claimDead`, documented there. */
  async claimDead(before: Date, limit: number): Promise<readonly OutboxClaim[]> {
    // raw-sql: the system function claims old dead letters across tenants; each is deleted in its tenant
    return claimsOf(
      await this.database
        .em()
        .execute(
          "select id, tenant_id, available_at from outbox.claim_dead_messages(?::timestamptz, ?::integer)",
          [before, limit],
        ),
    );
  }

  /** Implements `OutboxDriver.holding`, documented there. */
  async holding(value: string): Promise<readonly OutboxMessage[]> {
    // raw-sql: the outbox has no model; the jsonb text holds the value as a JSON string, so position() narrows the
    // scan without a jsonpath (whose `?` would clash with the bindings), and the walk below drops a key that matched
    const rows = await this.database
      .em()
      .execute(
        `select ${COLUMNS} from ${TABLE} where position(? in data::text) > 0 order by occurred_at, id`,
        [JSON.stringify(value)],
      );
    return ROWS.parse(rows)
      .map(messageOf)
      .filter((message) => holdsValue(message.data, value));
  }

  /** Implements `OutboxDriver.rewrite`, documented there. */
  async rewrite(id: PublicId<"evt">, data: unknown): Promise<boolean> {
    // raw-sql: the outbox has no model; one parameterised update of the payload, returning the row it changed (none
    // when row security hides a platform row from a tenant session)
    const rows = (await this.database
      .em()
      .execute(`update ${TABLE} set data = ?::jsonb where id = ? returning id`, [
        JSON.stringify(data ?? null),
        id,
      ])) as readonly unknown[];
    return rows.length > 0;
  }

  /** Implements `OutboxDriver.deadLetter`, documented there. */
  async deadLetter(id: PublicId<"evt">, error: OutboxError, at: Date): Promise<void> {
    // raw-sql: the outbox has no model; one parameterised update per outcome
    await this.database
      .em()
      .execute(
        `update ${TABLE} set attempts = attempts + 1, dead_at = ?, last_error = ?::jsonb where id = ?`,
        [at, JSON.stringify(error), id],
      );
  }
}
