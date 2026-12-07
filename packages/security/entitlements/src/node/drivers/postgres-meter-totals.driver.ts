/**
 * Stackra file contract:
 * Purpose: `PostgresMeterTotalsDriver`, the `postgres` driver of `MeterTotals`: a product's own rollup of its
 *          `usage.recorded` events (one row per tenant, scope, meter and UTC day in `entitlements.meter_totals`), so a
 *          quota-gated action has totals before the usage service runs, and a host moves to the usage service later
 *          by config alone (`ServiceMeterTotalsDriver`). `record` adds one event (the listener calls it); `total`
 *          answers a quota window from the day rows.
 * Boundary: implements the port plus `record`. It runs in the caller's transaction and reads and writes only the
 *           call's own owner: every statement names `tenant_id` against `app.tenant_id` as well as the forced policy,
 *           so a tenant never reads the platform's rows the policy lets it see. `record` is idempotent on the event
 *           id (`entitlements.meter_events`), so a redelivered event changes nothing. Totals are per UTC day, so a
 *           window must start and end at UTC midnight (every `QuotaPeriod` does); any other window is refused rather
 *           than answered inexactly. A meter rolled up under two kinds is refused too, so a quota is never read from a
 *           mixed total. A `unique` meter's subject is stored only as its SHA-256. Raw SQL with every value bound
 *           (ADR 0160).
 * Runtime: node
 * Governing contract: ADR 0216 (decisions 3 and 5, as amended 2026-12-07: a Postgres rollup until the usage service
 *                     takes over by config); ADR 0239 (2026-11-07 amendment, gap C); ADR 0160; ADR 0263 (a driver is
 *                     named by its file: `postgres`); STA-3542.
 */
import { Driver } from "@stackra/container";
import { MeterKind, type PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";

import { MeterTotals } from "#contracts/ports/meter-totals.port";
import type { MeterUsage } from "#node/types/meter-usage.type";

/** The day rollup table. */
const TOTALS = '"entitlements"."meter_totals"';

/** The distinct values of the unique meters. */
const SUBJECTS = '"entitlements"."meter_subjects"';

/** The ids of the events already counted. */
const EVENTS = '"entitlements"."meter_events"';

/**
 * The kind a day row takes when the same meter was counted under two kinds on that day (a meter whose declaration
 * changed mid-day), so `total` refuses it rather than answering a total mixed from two aggregations.
 */
const MIXED_KIND = "mixed";

/**
 * The day row's upsert, built once at module load from the fixed `MeterKind` values (never from a call's input, so
 * every value of a call stays a bind parameter). How a second value combines depends on the meter's kind: `max` keeps
 * the larger, `last` the later, `unique` keeps 0 (its distinct values live in `meter_subjects`), and `count` and `sum`
 * add. A second value of another kind marks the row `mixed` (`MIXED_KIND`), which `total` refuses.
 */
const UPSERT_TOTAL =
  `insert into ${TOTALS} (scope_id, meter, day, kind, total, last_at) values (?, ?, ?, ?, ?, ?) ` +
  "on conflict (tenant_id, scope_id, meter, day) do update set " +
  "total = case excluded.kind " +
  `when '${MeterKind.Max}' then greatest(meter_totals.total, excluded.total) ` +
  `when '${MeterKind.Last}' then case when excluded.last_at >= meter_totals.last_at ` +
  "then excluded.total else meter_totals.total end " +
  `when '${MeterKind.Unique}' then 0 ` +
  "else meter_totals.total + excluded.total end, " +
  `kind = case when meter_totals.kind = excluded.kind then excluded.kind else '${MIXED_KIND}' end, ` +
  "last_at = greatest(meter_totals.last_at, excluded.last_at)";

/** The call's own rows: its tenant's, or the platform's outside a tenant, as the tables' policies write them. */
const OWN = "tenant_id is not distinct from nullif(current_setting('app.tenant_id', true), '')";

/** One day row's aggregates for one kind, as Postgres answers them (numerics arrive as text). */
interface KindRow {
  readonly kind: string;
  readonly summed: string | number | null;
  readonly largest: string | number | null;
  readonly latest: string | number | null;
}

/** The raw-SQL surface of the entity manager this driver uses. */
interface Sql {
  execute: (statement: string, params: readonly unknown[]) => Promise<unknown>;
}

/** Milliseconds in a day. */
const DAY_MS = 86_400_000;

/**
 * Meter totals from the product's own Postgres rollup.
 *
 * @example
 * // generated wiring: { port: MeterTotals, candidates: { postgres: … }, deps: { postgres: [Database] } }
 * const used = await totals.total("ai.tokens", scope, from, to);
 */
export class PostgresMeterTotalsDriver extends Driver(MeterTotals) {
  /** The connected database; its entity manager is the running transaction's. */
  private readonly database: Database;

  /**
   * @param database - the connected database.
   */
  constructor(database: Database) {
    super();
    this.database = database;
  }

  /** Whether `at` is exactly a UTC midnight. */
  private static isUtcMidnight(at: Date): boolean {
    return at.getTime() % DAY_MS === 0;
  }

  /** The UTC midnight that starts `at`'s day. */
  private static utcDay(at: Date): Date {
    const ms = at.getTime();
    return new Date(ms - (((ms % DAY_MS) + DAY_MS) % DAY_MS));
  }

  /** The SHA-256 of `value` as lower-case hex, through Web Crypto, so a distinct value is never stored. */
  private static async sha256Hex(value: string): Promise<string> {
    const bytes = new TextEncoder().encode(value);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(
      "",
    );
  }

  /**
   * Implements `MeterTotals.total`, documented there. A meter with no usage in the window totals 0.
   *
   * @throws RangeError when the window does not start and end at UTC midnight, or ends before it starts.
   * @throws Error when the meter was rolled up under more than one kind in the window, across days or on one day.
   */
  async total(meter: string, scope: PublicId | undefined, from: Date, to: Date): Promise<number> {
    const aligned =
      PostgresMeterTotalsDriver.isUtcMidnight(from) && PostgresMeterTotalsDriver.isUtcMidnight(to);
    if (!aligned || to.getTime() < from.getTime())
      throw new RangeError(
        `${meter} is rolled up per UTC day, so its window must run from one UTC midnight to a later one`,
      );
    const rows = (await this.sql().execute(
      // raw-sql: each kind's aggregates over the window's day rows, in the call's own owner and scope
      `select kind, sum(total) as summed, max(total) as largest, ` +
        `(array_agg(total order by last_at desc))[1] as latest from ${TOTALS} ` +
        `where ${OWN} and scope_id is not distinct from ? and meter = ? and day >= ? and day < ? group by kind`,
      [scope ?? null, meter, from, to],
    )) as readonly KindRow[];
    const [row, other] = rows;
    if (row === undefined) return 0;
    if (other !== undefined)
      throw new Error(
        `${meter} was rolled up as both ${row.kind} and ${other.kind}, so its total is unknown`,
      );
    if (row.kind === MIXED_KIND)
      throw new Error(
        `${meter} was rolled up under two kinds on one day of the window, so its total is unknown`,
      );
    if (row.kind === MeterKind.Unique) return this.distinct(meter, scope, from, to);
    if (row.kind === MeterKind.Max) return Number(row.largest ?? 0);
    if (row.kind === MeterKind.Last) return Number(row.latest ?? 0);
    return Number(row.summed ?? 0);
  }

  /**
   * Adds one metered call to its day row, once per event id.
   *
   * @param usage - the call's meter, kind, value, subject, scope, event id and time.
   * @returns true when the call was counted, false when its event id was counted before.
   */
  async record(usage: MeterUsage): Promise<boolean> {
    const sql = this.sql();
    const fresh = (await sql.execute(
      // raw-sql: claims the event id; a redelivery finds it taken and counts nothing
      `insert into ${EVENTS} (event_id, counted_at) values (?, ?) on conflict (event_id) do nothing returning event_id`,
      [usage.eventId, usage.occurredAt],
    )) as readonly unknown[];
    if (fresh.length === 0) return false;
    const day = PostgresMeterTotalsDriver.utcDay(usage.occurredAt);
    const scope = usage.scopeId ?? null;
    const value = usage.kind === MeterKind.Unique ? 0 : usage.value;
    await sql.execute(
      // raw-sql: the day row's upsert (UPSERT_TOTAL); how a second value combines depends on the meter's kind
      UPSERT_TOTAL,
      [scope, usage.meter, day, usage.kind, value, usage.occurredAt],
    );
    if (usage.kind === MeterKind.Unique && usage.subject !== undefined)
      await sql.execute(
        // raw-sql: the distinct value, hashed, once per day
        `insert into ${SUBJECTS} (scope_id, meter, day, subject_hash) values (?, ?, ?, ?) ` +
          "on conflict (tenant_id, scope_id, meter, day, subject_hash) do nothing",
        [scope, usage.meter, day, await PostgresMeterTotalsDriver.sha256Hex(usage.subject)],
      );
    return true;
  }

  /** The distinct values of a unique meter over the window's days. */
  private async distinct(
    meter: string,
    scope: PublicId | undefined,
    from: Date,
    to: Date,
  ): Promise<number> {
    const rows = (await this.sql().execute(
      // raw-sql: distinct hashed values over the window, in the call's own owner and scope
      `select count(distinct subject_hash) as n from ${SUBJECTS} ` +
        `where ${OWN} and scope_id is not distinct from ? and meter = ? and day >= ? and day < ?`,
      [scope ?? null, meter, from, to],
    )) as readonly { readonly n: string | number }[];
    return Number(rows[0]?.n ?? 0);
  }

  /** The running transaction's entity manager, as raw SQL. */
  private sql(): Sql {
    return this.database.em() as unknown as Sql;
  }
}
