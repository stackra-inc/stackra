/**
 * Stackra file contract:
 * Purpose: `CrudService<M>`, the kind base of a module service over one model: `class OrderService extends
 *          CrudService<Order>` inherits the repository reads and writes, `update`, the table read of a resource
 *          (`table(input, { where, period, count })`, with range, date-range, comparison, contains and null filters, a
 *          multi-key sort and the row count) and the metrics of a KPI (`metrics(period, { on, timeZone })`: any
 *          aggregate, a series by hour to quarter in the call's time zone, a breakdown by a dimension).
 * Boundary: a service (it extends container's `Service`, so its binding kind is `service`); its own constructor
 *           dependencies are the subclass's, and it calls `super()` with none. The model comes from the type argument,
 *           which gen registers; the entity manager is the running context's, so every method runs inside the
 *           caller's transaction (an action's unit of work) and a query reads on a fork. Inside a detached call
 *           (`ctx.detach()`, a stream or a long loop) an operation that runs outside a transaction runs as one step of
 *           it (`step`, through `Database.detached()`): its own short transaction with the call's isolation; `each`,
 *           `chunk` and `metrics` are not wrapped (the caller opens the step). A hand-written method of the same name
 *           overrides an inherited one. Every read (`find`, `findOne`, `findOneOrFail`, `count`, `sum`,
 *           `countDistinct`, `table`, `metrics`, and `lock`, which also takes a row lock: exclusive or shared, waiting,
 *           `nowait` or `skipLocked`) ANDs in the bound
 *           `VisibilityFilter`'s conditions, on top of row-level security; writes (`increment` among them) and `purge`
 *           carry none. A `Cached` model's `findOne`/`findOneOrFail` by `{ id }`
 *           alone, outside a transaction, reads through the shared entity cache (`entityCacheOf`), evicted on change by
 *           `CacheInvalidationService`. `update` takes the caller's `expectedVersion`. Database errors stay the
 *           driver's here (a caller may catch `UniqueViolation`); the action's unit of work raises them as refusals.
 *           Native updates (`increment`, `repath`) set the
 *           `Timestamps`/`UserStamps` fields themselves, since no entity event fires for them, and report the rows they
 *           reach to the connected `NativeWriteWatcher` (the outbox change feed) when it watches the model. Deletes follow the model's delete policy (ADR 0134 d4): `delete` soft-deletes
 *           or archives a `SoftDeletes`/`Archivable` model's rows and hard-deletes any other's, `restore` brings kept
 *           rows back, `forceDelete` and `purge` remove them for good; the drivers' `deleted`/`archived` filters hide
 *           kept rows from every read unless `DeletedReadOptions` asks for them. `purge` skips every row the connected `HoldRegistry` holds. `repath` moves
 *           a scope subtree's rows to a new path prefix, the step every service takes when a scope node moves. A `HasTree`
 *           model reads `children`, `ancestors` and `descendants` by its `treePath`, and changes a record's parent only
 *           with `move`, the same prefix rewrite on `treePath`; `update`, `updateWhere` and `upsert` refuse `parentId`. An
 *           `AppendOnly` model's rows are never changed: `update`, `updateWhere`, `upsert`, `increment`, `delete`,
 *           `deleteWhere`, `restore` and `repath` refuse with `AppendOnlyWriteError`; `purge` and `forceDelete`
 *           (retention, erasure) still remove them. The bulk verbs match the flush path: `insertMany` and `upsert` write
 *           through one flush (stamps, encryption and change records from the subscribers), `updateWhere` is one native
 *           statement with stamps and a change report (a flush when it sets an encrypted field), `deleteWhere` is
 *           `delete`; `each`/`chunk` walk by keyset and `page` reads a numbered page with its total. No write takes a
 *           system field (`SYSTEM_FIELDS` of the model's traits) from its caller: `SystemFieldWriteError`, except the
 *           id of a new row. A `HasMetadata` model's `metadata` is checked on every write (`MetadataInvalidError`). A
 *           `requiresNew` write inside a running transaction of a one-session database (the local `stackra dev` run on
 *           PGlite, `sharesSession`) runs as a savepoint of it, never on a second connection (STA-3793).
 * Runtime: node
 * Governing contract: ADR 0105 as amended by ADR 0294; ADR 0097 (decision 5.3); ADR 0307 (rules 2 and 16);
 *                     ADR 0305 (rule 5: partner by type argument); ADR 0136 (decision 2); ADR 0333 (decision 4);
 *                     ADR 0134 (2026-10-24 amendment: legal holds); ADR 0411 (subtree move); STA-1239 (row lock,
 *                     atomic increment, `update` with `requiresNew`); reporting gaps 5 (filter operators, multi-key sort)
 *                     and 6 (table counts) and 10 (metrics grains, aggregates and breakdown);
 *                     data-layer gaps mo5 and mo6 (`expectedVersion`, database errors as refusals); mo10 (native writes
 *                     reach the change feed); mo3 (`AppendOnly` enforced); mo6 P1 part (`lock` options);
 *                     mo9, mo14 and sc9 (bulk verbs, `each`/`chunk`, offset `page`); ADR 0367 (`upsert`); mo21 (system fields);
 *                     mo16 (`HasTree` reads and `move`); ca5 (the `Cached` entity cache on `findOne` by id); mo18
 *                     (`HasMetadata` bound); STA-3793 (one session in a dev run on PGlite).
 */
import { CursorError, LockMode, TransactionPropagation, raw } from "@mikro-orm/core";
import type {
  CountOptions,
  EntityData,
  FilterQuery,
  FindOneOptions,
  FindOptions,
  Loaded,
  RequiredEntityData,
} from "@mikro-orm/core";
import type { EntityManager, QBFilterQuery } from "@mikro-orm/postgresql";
import type { Period } from "@stackra/actions";
import { Service } from "@stackra/container";
import type { AnyClass } from "@stackra/container";
import { SortDirection } from "@stackra/contracts";
import { NotFoundError } from "@stackra/errors";
import { encryptedFieldsOf, systemFieldsOf, traitsOf } from "@stackra/model";

import { BULK_LIMITS } from "#core/constants/bulk-limits.constant";
import { DELETE_FILTERS } from "#core/constants/delete-filters.constant";
import { AppendOnlyWriteError } from "#core/errors/append-only-write.error";
import { SystemFieldWriteError } from "#core/errors/system-field-write.error";
import { TableCursorInvalidError } from "#core/errors/table-cursor-invalid.error";
import { TableFilterInvalidError } from "#core/errors/table-filter-invalid.error";
import { HOLD_HOST } from "#core/constants/hold-host.constant";
import { HOLD_LINK_FIELDS } from "#core/constants/hold-link-fields.constant";
import { NATIVE_WRITE_HOST } from "#core/constants/native-write-host.constant";
import { LTREE_PATH } from "#core/constants/ltree-path.constant";
import { callTimeZone } from "#core/functions/call-time-zone.function";
import { columnOf } from "#core/functions/column-of.function";
import { disposableIds } from "#core/functions/disposable-ids.function";
import { entityCacheOf } from "#core/functions/entity-cache-of.function";
import { filterCondition } from "#core/functions/filter-condition.function";
import { holdConnection } from "#core/functions/hold-connection.function";
import { filterOf } from "#core/functions/filter-of.function";
import { holdLinksOf } from "#core/functions/hold-links-of.function";
import { checkMetadata } from "#core/functions/check-metadata.function";
import { hasMetadata } from "#core/functions/has-metadata.function";
import { isAppendOnly } from "#core/functions/is-append-only.function";
import { isTree } from "#core/functions/is-tree.function";
import { modelOf } from "#core/functions/model-of.function";
import { quoteIdentifier } from "#core/functions/quote-identifier.function";
import { readRowSecuritySettings } from "#core/functions/read-row-security-settings.function";
import { replayRowSecuritySettings } from "#core/functions/replay-row-security-settings.function";
import { rowKey } from "#core/functions/row-key.function";
import { runInSharedSession } from "#core/functions/run-in-shared-session.function";
import { sharesSession } from "#core/functions/shares-session.function";
import { stampFields } from "#core/functions/stamp-fields.function";
import { tableCount } from "#core/functions/table-count.function";
import { treePath } from "#core/functions/tree-path.function";
import { StaleVersionError } from "#core/errors/stale-version.error";
import { visibleFilter } from "#core/functions/visible-filter.function";
import { watchedNativeWrite } from "#core/functions/watched-native-write.function";
import { Database } from "#core/ports/database.port";
import type { EachOptions } from "#core/types/each-options.type";
import type { MetricsOptions } from "#core/types/metrics-options.type";
import type { OffsetPage } from "#core/types/offset-page.type";
import type { PageOptions } from "#core/types/page-options.type";
import type { PageQuery } from "#core/types/page-query.type";
import type { NativeWrite } from "#core/types/native-write.type";
import type { Repository } from "#core/types/repository.type";
import type { TableOptions } from "#core/types/table-options.type";
import type { TablePage } from "#core/types/table-page.type";
import type { TableQuery } from "#core/types/table-query.type";
import type { DeletedReadOptions } from "#core/types/deleted-read-options.type";
import type { LockOptions } from "#core/types/lock-options.type";
import type { TableSort } from "#core/types/table-sort.type";
import type { TransactionOptions } from "#core/types/transaction-options.type";
import type { UpdateOptions } from "#core/types/update-options.type";
import type { UpsertOptions } from "#core/types/upsert-options.type";
import type { UpsertResult } from "#core/types/upsert-result.type";
import { Disposal } from "#contracts/enums/disposal.enum";
import type { Where } from "#contracts/types/where.type";
import { MetricsReader } from "#core/values/metrics-reader.value";

/** The system field a create may set: a caller may mint the id of a new row (a dedup row, an idempotent import). */
const CREATE_ALLOWED: readonly string[] = ["id"];

/** The writes that change existing rows, so they may not set a `HasTree` record's `parentId`. */
const TREE_MOVES: ReadonlySet<string> = new Set(["update", "updateWhere", "upsert"]);

/** The most keys a table sort takes before the primary key; each one needs an index to stay fast. */
const MAX_SORT_KEYS = 3;

/** A nested object for a dotted path: `nest("totals.totalMinor", "desc")` is `{ totals: { totalMinor: "desc" } }`. */
function nest(path: string, value: unknown): Record<string, unknown> {
  return path
    .split(".")
    .reduceRight<Record<string, unknown>>((inner, key) => ({ [key]: inner }), value as never);
}

/**
 * `em`, once it has written the unit of work's pending changes when a transaction is running, so a read sees a value set
 * earlier in that transaction. MikroORM's auto flush misses a field set on a loaded row, through `update` (`assign`) or
 * a plain setter. Outside a transaction nothing is written early. A module function, not a member, so a subclass may
 * declare any member name.
 */
async function settled(em: EntityManager): Promise<EntityManager> {
  // reason: a unit test may hand the service a partial entity manager with no `isInTransaction`; it runs outside one
  if (typeof em.isInTransaction === "function" && em.isInTransaction()) await em.flush();
  return em;
}

/**
 * The base of a module service over `M`.
 *
 * @example
 * export class OrderService extends CrudService<Order> {
 *   constructor(private readonly lifecycle: OrderStateMachine) {
 *     super();
 *   }
 *
 *   findStale(cutoff: Date, limit: number): Promise<Order[]> {
 *     return this.find({ status: OrderStatus.PendingPayment, createdAt: { $lt: cutoff } }, { limit });
 *   }
 * }
 */
export abstract class CrudService<M extends object> extends Service implements Repository<M> {
  /** Implements `Repository.find`, documented there; `DeletedReadOptions` reach the rows a delete policy hides. */
  find<H extends string = never>(
    where: Where<M>,
    options?: FindOptions<M, H> & DeletedReadOptions,
  ): Promise<Loaded<M, H>[]> {
    return this.step(async () => {
      const [filter, rest] = await this.readOf(where, options);
      return (await settled(this.em())).find(this.model(), filter, rest);
    });
  }

  /**
   * Implements `Repository.findOne`, documented there; `DeletedReadOptions` reach the rows a delete policy hides. A
   * `Cached` model's read by `{ id }` alone, outside a transaction, is answered from the entity cache (`entityCacheOf`).
   */
  findOne<H extends string = never>(
    where: Where<M>,
    options?: FindOneOptions<M, H> & DeletedReadOptions,
  ): Promise<Loaded<M, H> | null> {
    return this.step(async () => {
      const [filter, rest] = await this.readOf(where, options);
      const em = await settled(this.em());
      const cache = rest === undefined ? entityCacheOf(em, this.model(), filter) : undefined;
      return em.findOne(this.model(), filter, cache === undefined ? rest : { cache });
    });
  }

  /**
   * Implements `Repository.findOneOrFail`, documented there; served by the entity cache as `findOne` is.
   *
   * @throws NotFoundError when no row matches, or none the caller may see.
   */
  findOneOrFail<H extends string = never>(
    where: Where<M>,
    options?: FindOneOptions<M, H> & DeletedReadOptions,
  ): Promise<Loaded<M, H>> {
    return this.step(async () => {
      const [filter, rest] = await this.readOf(where, options);
      const em = await settled(this.em());
      const cache = rest === undefined ? entityCacheOf(em, this.model(), filter) : undefined;
      return em.findOneOrFail(this.model(), filter, {
        ...rest,
        ...(cache === undefined ? {} : { cache }),
        failHandler: () => NotFoundError.create(),
      });
    });
  }

  /** Implements `Repository.count`, documented there; `DeletedReadOptions` count the rows a delete policy hides. */
  count(where: Where<M> = {} as Where<M>, options?: DeletedReadOptions): Promise<number> {
    return this.step(async () => {
      const [filter, rest] = await this.readOf<CountOptions<M>>(where, options);
      const em = await settled(this.em());
      return rest === undefined
        ? em.count(this.model(), filter)
        : em.count(this.model(), filter, rest);
    });
  }

  /** Implements `Repository.sum`, documented there. */
  sum(field: string, where: Where<M> = {} as Where<M>): Promise<number> {
    return this.step(() => {
      return this.aggregate((column) => `coalesce(sum(${column}), 0)`, field, where);
    });
  }

  /** Implements `Repository.countDistinct`, documented there. */
  countDistinct(field: string, where: Where<M> = {} as Where<M>): Promise<number> {
    return this.step(() => {
      return this.aggregate((column) => `count(distinct ${column})`, field, where);
    });
  }

  /**
   * Implements `Repository.lock`, documented there: exclusive (`for update`) unless `shared` (`for share`), and waiting
   * for a held row unless `nowait` (fail at once) or `skipLocked` (take the next free match, or null). It flushes the
   * unit of work's pending changes before it reads the row again, so a value assigned since an earlier lock survives.
   *
   * @throws NotFoundError when no row matches, or none the caller may see (not with `skipLocked`, which returns null).
   * @throws TypeError when both `nowait` and `skipLocked` are given.
   * @throws ValidationError (MikroORM) when no transaction is running.
   */
  lock(where: Where<M>, options?: LockOptions & { readonly skipLocked?: false }): Promise<M>;

  /** Locks a matching row under any `options`; with `skipLocked` it returns null when every match is held. */
  lock(where: Where<M>, options: LockOptions): Promise<M | null>;

  /** Locks the matching row with the mode `options` picks; the overloads above document the contract. */
  lock(where: Where<M>, options: LockOptions = {}): Promise<M | null> {
    return this.step(() => {
      const { shared = false, nowait = false, skipLocked = false } = options;
      if (nowait && skipLocked)
        throw new TypeError("a lock either fails at once (nowait) or skips held rows (skipLocked)");
      const lockMode = skipLocked
        ? shared
          ? LockMode.PESSIMISTIC_PARTIAL_READ
          : LockMode.PESSIMISTIC_PARTIAL_WRITE
        : nowait
          ? shared
            ? LockMode.PESSIMISTIC_READ_OR_FAIL
            : LockMode.PESSIMISTIC_WRITE_OR_FAIL
          : shared
            ? LockMode.PESSIMISTIC_READ
            : LockMode.PESSIMISTIC_WRITE;
      // `refresh` so a row the unit of work loaded before the wait is read again as the lock holder left it. The flush
      // first writes this unit's own pending changes, which the refresh would otherwise overwrite: locking a row twice
      // in one transaction dropped an assigned, unflushed value (every document numbered 1).
      return this.em()
        .flush()
        .then(() =>
          skipLocked
            ? (this.findOne(where, { lockMode, refresh: true }) as Promise<M | null>)
            : (this.findOneOrFail(where, { lockMode, refresh: true }) as Promise<M>),
        );
    });
  }

  /**
   * Implements `Repository.increment`, documented there.
   *
   * @throws TypeError when `by` is not a finite number or `field` is not a single-column field.
   * @throws AppendOnlyWriteError for an `AppendOnly` model.
   */
  increment(where: Where<M>, field: string, by = 1): Promise<number> {
    return this.step(() => {
      if (!Number.isFinite(by)) throw new TypeError(`increment takes a finite step, got ${by}`);
      this.refuseAppendOnly("increment");
      const em = this.em();
      const model = this.model();
      const column = quoteIdentifier(columnOf(em.getMetadata(model), field));
      // raw-sql: `col = col + ?` is the one atomic form; read-modify-write loses concurrent steps. The step is a parameter.
      return this.watched("updated", [field], filterOf(where), (filter) =>
        em.nativeUpdate(
          model,
          filter as never,
          {
            ...stampFields(model, "update"),
            ...nest(field, raw(`${column} + ?`, [by])),
          } as never,
        ),
      );
    });
  }

  /**
   * Implements `Repository.create`, documented there.
   *
   * @throws SystemFieldWriteError when `data` sets a system field other than the id.
   */
  create(data: RequiredEntityData<M>): M {
    this.refuseSystemFields("create", data, CREATE_ALLOWED);
    return this.em().create(this.model(), data);
  }

  /**
   * Implements `Repository.insert`, documented there.
   *
   * @throws SystemFieldWriteError when `data` sets a system field other than the id.
   */
  insert(data: RequiredEntityData<M>, options: TransactionOptions = {}): Promise<M> {
    return this.step(() => {
      this.refuseSystemFields("insert", data, CREATE_ALLOWED);
      return this.writeNow(options, async (em) => {
        const row = em.create(this.model(), data);
        await em.flush();
        return row;
      });
    });
  }

  /**
   * Implements `Repository.insertMany`, documented there: every row is created in the unit of work and flushed at once
   * in a savepoint (or its own transaction), so the ORM batches the insert statements and the flush subscribers stamp,
   * seal the encrypted fields and record each row's change, as for `insert`.
   *
   * @throws SystemFieldWriteError when a row sets a system field other than the id.
   */
  insertMany(
    rows: readonly RequiredEntityData<M>[],
    options: TransactionOptions = {},
  ): Promise<M[]> {
    return this.step(async () => {
      for (const row of rows) this.refuseSystemFields("insertMany", row, CREATE_ALLOWED);
      if (rows.length === 0) return [];
      return this.writeNow(options, async (em) => {
        const created = rows.map((data) => em.create(this.model(), data));
        await em.flush();
        return created;
      });
    });
  }

  /**
   * Implements `Repository.upsert`, documented there. The stored rows are read by `by` in batches (soft-deleted and
   * archived ones too, which a unique index still covers), the matches are assigned and the rest created, and one flush
   * writes them in a savepoint (or its own transaction): the flush subscribers stamp, seal and record each change, and
   * a `Versioned` row raises its version. A row inserted by another transaction between the read and the flush fails
   * the flush with the unique violation (a retryable conflict for the caller).
   *
   * @throws TypeError when `by` is empty, a row lacks a `by` value, or two rows share one key.
   * @throws AppendOnlyWriteError for an `AppendOnly` model, whose rows are never changed.
   * @throws SystemFieldWriteError when a row sets a system field other than the id or a `by` field.
   */
  upsert(rows: readonly RequiredEntityData<M>[], options: UpsertOptions): Promise<UpsertResult<M>> {
    return this.step(async () => {
      const { by } = options;
      if (by.length === 0) throw new TypeError("upsert matches rows by at least one field");
      this.refuseAppendOnly("upsert");
      for (const row of rows) this.refuseSystemFields("upsert", row, [...CREATE_ALLOWED, ...by]);
      const keys = rows.map((row, index) => {
        const key = rowKey(row, by);
        if (key === undefined)
          throw new TypeError(
            `upsert row ${index} has no value for every field of ${by.join(", ")}`,
          );
        return key;
      });
      if (new Set(keys).size !== keys.length)
        throw new TypeError(`upsert names one ${by.join(", ")} key twice`);
      if (rows.length === 0) return { rows: [], created: 0, updated: 0 };
      const model = this.model();
      return this.writeNow(options, async (em) => {
        const stored = new Map<string, M>();
        for (let start = 0; start < rows.length; start += BULK_LIMITS.batch) {
          const slice = rows.slice(start, start + BULK_LIMITS.batch);
          const found = await em.find(
            model,
            {
              $or: slice.map((row) =>
                Object.fromEntries(
                  by.map((field) => [field, (row as Record<string, unknown>)[field]]),
                ),
              ),
            } as never,
            { filters: { deleted: false, archived: false } },
          );
          for (const row of found) stored.set(rowKey(row, by) ?? "", row as M);
        }
        let created = 0;
        const written = rows.map((data, index) => {
          const match = stored.get(keys[index] ?? "");
          if (match !== undefined) return em.assign(match, data as never) as M;
          created += 1;
          return em.create(model, data);
        });
        await em.flush();
        return { rows: written, created, updated: rows.length - created };
      });
    });
  }

  /**
   * Implements `Repository.updateWhere`, documented there. One statement sets `data` and the stamps on every matching
   * row (raising `version` on a `Versioned` model) and reports the rows to the change feed. When `data` sets a field
   * the model encrypts, the rows are read in batches, assigned and flushed instead, so the encrypted-fields subscriber
   * seals the value: a native statement would store it in clear.
   *
   * @returns how many rows changed.
   * @throws AppendOnlyWriteError for an `AppendOnly` model.
   * @throws SystemFieldWriteError when `data` sets a system field.
   */
  updateWhere(where: Where<M>, data: EntityData<M>): Promise<number> {
    return this.step(async () => {
      this.refuseAppendOnly("updateWhere");
      this.refuseSystemFields("updateWhere", data);
      const fields = Object.keys(data);
      if (fields.length === 0) return 0;
      const model = this.model();
      const sealed = new Set(encryptedFieldsOf(model));
      if (fields.some((field) => sealed.has(field))) return this.updateEach(where, data);
      const em = this.em();
      const versioned = traitsOf(model).some((trait) => trait.name === "versioned");
      const version = versioned
        ? // raw-sql: `version = version + 1`, the optimistic lock's step, which a native statement must take itself
          { version: raw(`${quoteIdentifier(columnOf(em.getMetadata(model), "version"))} + 1`) }
        : {};
      return this.watched("updated", fields, filterOf(where), (filter) =>
        em.nativeUpdate(
          model,
          filter as never,
          { ...data, ...stampFields(model, "update"), ...version } as never,
        ),
      );
    });
  }

  /**
   * Implements `Repository.deleteWhere`, documented there: `delete` by its policy, under the bulk verbs' name. Async,
   * so `delete`'s synchronous append-only refusal arrives as a rejection like the other bulk verbs'.
   */
  deleteWhere(where: Where<M>): Promise<number> {
    return this.step(async () => {
      return this.delete(where);
    });
  }

  /**
   * Implements `Repository.chunk`, documented there: keyset reads by the primary key, each of `batch` rows, through
   * `find`, so visibility and the delete filters apply.
   *
   * @yields each batch of matching rows, in primary-key order; the last one may be short.
   * @throws TypeError when `batch` is not a whole number from 1 to 10,000, or the model has a composite primary key.
   */
  async *chunk(
    where: Where<M> = {} as Where<M>,
    options: EachOptions = {},
  ): AsyncGenerator<M[], void, undefined> {
    const { batch = BULK_LIMITS.batch, ...hidden } = options;
    if (!Number.isInteger(batch) || batch < 1 || batch > BULK_LIMITS.maxBatch)
      throw new TypeError(
        `a batch is a whole number from 1 to ${BULK_LIMITS.maxBatch}, got ${batch}`,
      );
    const keys = this.em().getMetadata(this.model()).primaryKeys;
    const [key] = keys;
    if (key === undefined || keys.length !== 1)
      throw new TypeError(`${this.model().name} has no single-column primary key to walk by`);
    let after: unknown;
    for (;;) {
      const page = (
        after === undefined ? where : { $and: [filterOf(where), { [key]: { $gt: after } }] }
      ) as Where<M>;
      const rows = (await this.find(page, {
        ...hidden,
        orderBy: { [key]: SortDirection.Asc },
        limit: batch,
      } as never)) as M[];
      if (rows.length === 0) return;
      yield rows;
      if (rows.length < batch) return;
      after = (rows.at(-1) as Record<string, unknown>)[key];
    }
  }

  /**
   * Implements `Repository.each`, documented there: the rows of `chunk`, one at a time.
   *
   * @yields each matching row, in primary-key order.
   */
  async *each(
    where: Where<M> = {} as Where<M>,
    options: EachOptions = {},
  ): AsyncGenerator<M, void, undefined> {
    for await (const rows of this.chunk(where, options)) yield* rows;
  }

  /**
   * Implements `Repository.page`, documented there.
   *
   * @throws TableFilterInvalidError when `page` is not a whole number from 1, `perPage` not one from 1 to 500, or the
   *         sort takes more than three keys.
   */
  page<H extends string = never>(
    input: PageQuery,
    options: PageOptions<M, H> = {},
  ): Promise<OffsetPage<Loaded<M, H>>> {
    return this.step(async () => {
      const { page, perPage } = input;
      if (!Number.isInteger(page) || page < 1)
        throw TableFilterInvalidError.create({
          key: "page",
          reason: "a page is a whole number from 1",
        });
      if (!Number.isInteger(perPage) || perPage < 1 || perPage > BULK_LIMITS.maxPerPage)
        throw TableFilterInvalidError.create({
          key: "perPage",
          reason: `a page holds 1 to ${BULK_LIMITS.maxPerPage} rows`,
        });
      const { where = {} as Where<M>, populate, ...hidden } = options;
      const [filter, rest] = await this.readOf<FindOptions<M, H>>(where, {
        ...hidden,
        ...(populate === undefined ? {} : { populate }),
        orderBy: this.orderOf(input.sort),
        limit: perPage,
        offset: (page - 1) * perPage,
      });
      const [items, total] = await (
        await settled(this.em())
      ).findAndCount(this.model(), filter, rest);
      return { items, total, page, perPage, pages: Math.ceil(total / perPage) };
    });
  }

  /**
   * See `Repository.purge`. With a `HoldRegistry` connected, it removes only the matching rows no legal hold covers
   * (the registry logs each held one, and is told each row's registered subject links) and counts only those; with
   * none, one statement removes every match.
   */
  purge(where: Where<M>): Promise<number> {
    return this.step(async () => {
      const em = this.em();
      const model = this.model();
      const filter = filterOf(where);
      // A purge reaches soft-deleted and archived rows too: it is how they finally go.
      const filters = { deleted: false, archived: false };
      if (HOLD_HOST.registry === undefined)
        return this.watched(
          "deleted",
          [],
          filter,
          (narrowed) => em.nativeDelete(model, narrowed as never, { filters }),
          filters,
        );
      const [key = "id"] = em.getMetadata(model).primaryKeys;
      const linkFields = HOLD_LINK_FIELDS.get(model) ?? [];
      const rows = (await em.find(model, filter, {
        fields: [key, ...linkFields] as never,
        filters,
      })) as Record<string, unknown>[];
      const ids = rows.map((row) => String(row[key]));
      const free = await disposableIds(model, ids, Disposal.Purge, holdLinksOf(model, rows, key));
      if (free.length === 0) return 0;
      // Only the checked ids, so a row inserted after the read is never removed unchecked.
      const removed = await em.nativeDelete(
        model,
        { $and: [filter, { [key]: { $in: free } }] } as never,
        {
          filters,
        },
      );
      await this.report({ em, model, kind: "deleted", ids: free, fields: [] });
      return removed;
    });
  }

  /**
   * Deletes the rows matching `where` by the model's delete policy (ADR 0134 decision 4) and returns how many: a
   * `SoftDeletes` model sets `deletedAt`, an `Archivable` one `archivedAt` (both stamped, one statement, live rows
   * only), and any other model is hard-deleted through `purge`, so a legal hold still protects its rows.
   *
   * @throws AppendOnlyWriteError for an `AppendOnly` model, whose rows go only by `purge` (retention, erasure).
   */
  delete(where: Where<M>): Promise<number> {
    return this.step(() => {
      this.refuseAppendOnly("delete");
      const model = this.model();
      const policy = this.keptPolicy();
      if (policy === undefined) return this.purge(where);
      return this.watched("updated", [policy.field], filterOf(where), (filter) =>
        this.em().nativeUpdate(
          model,
          filter as never,
          {
            ...stampFields(model, "update"),
            [policy.field]: new Date(),
          } as never,
        ),
      );
    });
  }

  /**
   * Brings back the soft-deleted (or archived) rows matching `where` and returns how many.
   *
   * @throws TypeError for a model whose delete policy keeps no row (neither `SoftDeletes` nor `Archivable`).
   * @throws AppendOnlyWriteError for an `AppendOnly` model.
   */
  restore(where: Where<M>): Promise<number> {
    return this.step(() => {
      this.refuseAppendOnly("restore");
      const model = this.model();
      const policy = this.keptPolicy();
      if (policy === undefined)
        throw new TypeError(`${model.name} is hard-deleted: there is nothing to restore`);
      const filters = { [policy.filter]: false };
      return this.watched(
        "updated",
        [policy.field],
        { $and: [filterOf(where), { [policy.field]: { $ne: null } }] },
        (filter) =>
          this.em().nativeUpdate(
            model,
            filter as never,
            { ...stampFields(model, "update"), [policy.field]: null } as never,
            { filters },
          ),
        filters,
      );
    });
  }

  /** Removes the rows matching `where` for good, soft-deleted or archived ones included; a legal hold still applies. */
  forceDelete(where: Where<M>): Promise<number> {
    return this.step(() => {
      return this.purge(where);
    });
  }

  /**
   * Changes the one row matching `where`; written when the caller's unit of work flushes, at the latest when it commits
   * (a later read through this service in the transaction flushes first, so it sees the change). With `requiresNew` it is read,
   * changed and written now in a transaction of its own that commits even if the caller's rolls back (an attempt
   * counter kept across a failed delivery), as `insert` does. With `expectedVersion` (a `Versioned` model), a row at
   * another version is refused before anything changes; the ORM's own version check at flush catches a change made
   * after this read, which the unit of work raises as the same refusal.
   *
   * @throws NotFoundError when no row matches.
   * @throws StaleVersionError when the row's version is not `expectedVersion`.
   * @throws AppendOnlyWriteError for an `AppendOnly` model, before anything is read.
   * @throws SystemFieldWriteError when `data` sets a system field (pass the version as `expectedVersion`).
   */
  update(where: Where<M>, data: EntityData<M>, options: UpdateOptions = {}): Promise<M> {
    return this.step(async () => {
      this.refuseAppendOnly("update");
      this.refuseSystemFields("update", data);
      if (options.requiresNew === true) {
        const model = this.model();
        const filter = await visibleFilter(model, where);
        const change = async (em: EntityManager): Promise<M> => {
          const row = await em.findOneOrFail(model, filter, {
            failHandler: () => NotFoundError.create(),
          });
          this.checkVersion(row, options.expectedVersion);
          em.assign(row as M, data as never);
          await em.flush();
          return row as M;
        };
        const outer = this.em();
        // One session (a dev run on PGlite, STA-3793): a savepoint of the running transaction, never a second one.
        if (sharesSession(outer)) return runInSharedSession(outer, change);
        const settings = await readRowSecuritySettings(outer);
        return holdConnection(
          outer,
          () =>
            outer.transactional(
              async (em) => {
                await replayRowSecuritySettings(settings, (sql, params) =>
                  (em as EntityManager).execute(sql, params),
                );
                return change(em as EntityManager);
              },
              { propagation: TransactionPropagation.REQUIRES_NEW },
            ),
          true,
        );
      }
      const row = await this.findOneOrFail(where);
      this.checkVersion(row, options.expectedVersion);
      // reason: assign types its data as MikroORM's DTO union; EntityData<M> is what callers hold and assign takes
      this.em().assign(row as M, data as never);
      return row as M;
    });
  }

  /**
   * Moves a scope subtree's rows: every row whose `scopePath` is `from` or below it takes `to` in place of that prefix
   * (`platform.a.shop` becomes `platform.b.shop` when `platform.a` moves to `platform.b`), in one statement inside the
   * caller's transaction, so the move commits whole or not at all. A service calls it from its listener of
   * `ScopeMoved` (`@stackra/scope/node`). The session's scope must reach both paths (a grant at a common ancestor):
   * row-level security hides the rows outside it and refuses a new path outside it. Rows the entity manager already
   * loaded keep their old path until they are read again.
   *
   * @returns the number of rows moved; 0 when `from` and `to` are the same path.
   * @throws TypeError when either path is not an `ltree` path, `to` lies below `from`, or the model has no
   *         single-column `scopePath`.
   * @throws AppendOnlyWriteError for an `AppendOnly` model.
   */
  repath(from: string, to: string): Promise<number> {
    return this.step(async () => {
      if (!LTREE_PATH.test(from) || !LTREE_PATH.test(to))
        throw new TypeError(`repath needs two ltree paths, got "${from}" and "${to}"`);
      if (to.startsWith(`${from}.`))
        throw new TypeError(`"${to}" lies below "${from}": a subtree cannot move under itself`);
      if (from === to) return 0;
      this.refuseAppendOnly("repath");
      return this.rewritePrefix("scopePath", from, to);
    });
  }

  /**
   * The children of the `HasTree` record `id`: the visible rows whose `parentId` is `id`.
   *
   * @throws TypeError when the model has no `HasTree` trait.
   */
  children(id: string, options?: FindOptions<M> & DeletedReadOptions): Promise<M[]> {
    return this.step(async () => {
      this.treeColumn();
      return this.find({ parentId: id } as unknown as Where<M>, options);
    });
  }

  /**
   * The ancestors of the `HasTree` record `id`, root first: the visible rows whose `treePath` lies above its own.
   *
   * @throws NotFoundError when `id` is not a visible record.
   * @throws TypeError when the model has no `HasTree` trait.
   */
  ancestors(id: string): Promise<M[]> {
    return this.step(async () => {
      return this.subtreeRead(id, "@>");
    });
  }

  /**
   * The descendants of the `HasTree` record `id`, at every depth, each after its parent: the visible rows whose
   * `treePath` lies below its own, read through the GiST index.
   *
   * @throws NotFoundError when `id` is not a visible record.
   * @throws TypeError when the model has no `HasTree` trait.
   */
  descendants(id: string): Promise<M[]> {
    return this.step(async () => {
      return this.subtreeRead(id, "<@");
    });
  }

  /**
   * Moves the `HasTree` record `id` under `parentId` (a root when null), with its whole subtree: every row whose
   * `treePath` is the record's or below it takes the new prefix, and the record takes its new `parentId`, in one
   * statement inside the caller's transaction (the `repath` rewrite on `treePath`). Both records must be visible.
   *
   * @returns the number of rows moved; 0 when the record already sits there.
   * @throws NotFoundError when `id` or `parentId` is not a visible record.
   * @throws TypeError when the model has no `HasTree` trait, or `parentId` is the record or lies below it.
   * @throws AppendOnlyWriteError for an `AppendOnly` model.
   */
  move(id: string, parentId: string | null): Promise<number> {
    return this.step(async () => {
      this.treeColumn();
      this.refuseAppendOnly("move");
      const from = await this.treePathOf(id);
      const parent = parentId === null ? undefined : await this.treePathOf(parentId);
      if (parent !== undefined && (parent === from || parent.startsWith(`${from}.`)))
        throw new TypeError(
          `${parentId} lies at or below ${id}: a subtree cannot move under itself`,
        );
      const to = treePath(parent, id);
      if (to === from) return 0;
      const meta = this.em().getMetadata(this.model());
      const [key = "id"] = meta.primaryKeys;
      const idColumn = quoteIdentifier(columnOf(meta, key));
      const parentColumn = quoteIdentifier(columnOf(meta, "parentId"));
      return this.rewritePrefix("treePath", from, to, {
        parentId: raw(`case when ${idColumn} = ? then ? else ${parentColumn} end`, [id, parentId]),
      });
    });
  }

  /**
   * One page of a resource table: the input's filters (each a `TableFilter`) and the caller's `where` applied, sorted by
   * the input's keys (up to three) then the primary key (so ties page stably), read by cursor. With `options.count` the
   * page also carries the matching rows' count (`Count.Estimated` caps it at 10,000, ADR 0307 rule 12).
   *
   * @throws TableFilterInvalidError for a filter value outside the `TableFilter` vocabulary, or more than three sort
   *         keys.
   * @throws TableCursorInvalidError for a cursor no earlier page gave (malformed, forged or another table's).
   */
  table<H extends string = never>(
    input: TableQuery,
    options: TableOptions<M, H> = {},
  ): Promise<TablePage<Loaded<M, H>>> {
    return this.step(async () => {
      const em = await settled(this.em());
      const model = this.model();
      const orderBy = this.orderOf(input.sort);
      const filters = Object.entries(input.filter ?? {})
        .filter(([, value]) => value !== undefined)
        .map(([path, value]) => nest(path, filterCondition(path, value, options.period)));
      const visible = await visibleFilter(model, options.where ?? ({} as Where<M>));
      const where = { $and: [visible, ...filters] } as Where<M>;
      const cursor = await em
        .findByCursor(model, {
          where,
          orderBy,
          first: input.limit,
          ...(input.cursor === undefined ? {} : { after: input.cursor }),
          ...(options.populate === undefined ? {} : { populate: options.populate }),
          includeCount: false,
        })
        .catch((error: unknown) => {
          // A cursor the caller sent that does not decode to this order's keys is the caller's error, not ours.
          if (input.cursor !== undefined && error instanceof CursorError)
            throw TableCursorInvalidError.create(
              {},
              { fieldErrors: { cursor: "table_cursor_invalid" } },
            );
          throw error;
        });
      const next = cursor.hasNextPage ? cursor.endCursor : null;
      // After the page, not beside it: both statements share the call's connection.
      const count =
        options.count === undefined
          ? undefined
          : await tableCount(em, model, where as FilterQuery<M>, options.count);
      return {
        items: [...cursor.items] as Loaded<M, H>[],
        hasMore: cursor.hasNextPage,
        ...(next === null ? {} : { nextCursor: next }),
        ...(count === undefined ? {} : { count }),
      };
    });
  }

  /**
   * The metrics of the rows matching `options.where` whose `options.on` falls in `period` or the period before; a series
   * buckets in `options.timeZone`, else the running call's time zone, else UTC.
   */
  metrics(period: Period, options: MetricsOptions<M>): MetricsReader<M> {
    const model = this.model();
    const zoned = { ...options, timeZone: options.timeZone ?? callTimeZone() };
    return new MetricsReader(this.em(), model, period, zoned, () =>
      visibleFilter(model, options.where ?? ({} as Where<M>)),
    );
  }

  /** The entity manager of the running context; a raw query in a subclass method goes through it (ADR 0160). */
  protected em(): EntityManager {
    return Database.current().em();
  }

  /**
   * Runs `work`, one operation, as one step of the detached call the caller runs inside (`ctx.detach()`): its own
   * transaction with the call's isolation, when no transaction is running. Inside a transaction, or outside a
   * detached call, it runs `work` as it is. A subclass method that reads or writes more than once wraps itself in it.
   */
  protected step<T>(work: () => Promise<T>): Promise<T> {
    const detached = Database.detached();
    if (detached === undefined) return work();
    const em = this.em();
    // reason: a unit test may hand the service a partial entity manager with no `isInTransaction`; it runs outside one
    if (typeof em.isInTransaction === "function" && em.isInTransaction()) return work();
    return detached(work);
  }

  /** The model this service is typed against. */
  protected model(): AnyClass<M> {
    return modelOf<M>(this.constructor);
  }

  /**
   * The order of a table or page read: the sort's keys (up to three), then the primary key in the first key's direction
   * (newest first with no sort), so ties page stably.
   *
   * @throws TableFilterInvalidError for more than three sort keys.
   */
  private orderOf(
    sort: TableSort | readonly TableSort[] | undefined,
  ): NonNullable<FindOptions<M>["orderBy"]> {
    const [primary = "id"] = this.em().getMetadata(this.model()).primaryKeys;
    const sorts: readonly TableSort[] = sort === undefined ? [] : "key" in sort ? [sort] : sort;
    if (sorts.length > MAX_SORT_KEYS)
      throw TableFilterInvalidError.create({
        key: sorts.map((entry) => entry.key).join(","),
        reason: `a sort takes at most ${MAX_SORT_KEYS} keys`,
      });
    const direction = sorts[0]?.direction ?? SortDirection.Desc;
    return [
      ...sorts.map((entry) => nest(entry.key, entry.direction)),
      ...(sorts.some((entry) => entry.key === primary) ? [] : [{ [primary]: direction }]),
    ] as NonNullable<FindOptions<M>["orderBy"]>;
  }

  /**
   * Runs `work` now on its own entity manager: in a savepoint of the caller's transaction, or one of its own. A
   * transaction of its own runs on another connection, so the caller's row-security settings (scope, tenant) are
   * replayed in it first, as `Database.transaction` does with `requiresNew` (STA-2565), and it waits for its place in
   * the pool's `ConnectionGate` (STA-1716).
   */
  private async writeNow<T>(
    options: Pick<TransactionOptions, "requiresNew">,
    work: (em: EntityManager) => Promise<T>,
  ): Promise<T> {
    const outer = this.em();
    // One session (a dev run on PGlite, STA-3793): a savepoint of the running transaction, never a second one.
    if (options.requiresNew === true && sharesSession(outer))
      return runInSharedSession(outer, work);
    const settings = options.requiresNew === true ? await readRowSecuritySettings(outer) : [];
    // a transaction on a connection of its own waits for its place in the pool's gate first (STA-1716)
    return holdConnection(
      outer,
      () =>
        outer.transactional(
          async (em) => {
            await replayRowSecuritySettings(settings, (sql, params) =>
              (em as EntityManager).execute(sql, params),
            );
            return work(em as EntityManager);
          },
          {
            propagation:
              options.requiresNew === true
                ? TransactionPropagation.REQUIRES_NEW
                : TransactionPropagation.NESTED,
          },
        ),
      options.requiresNew === true,
    );
  }

  /**
   * `updateWhere` through the unit of work, for data that sets an encrypted field: each batch of matching rows is
   * assigned and flushed, so the flush subscribers seal, stamp and record it.
   */
  private async updateEach(where: Where<M>, data: EntityData<M>): Promise<number> {
    let changed = 0;
    for await (const rows of this.chunk(where)) {
      const em = this.em();
      for (const row of rows) em.assign(row, data as never);
      await em.flush();
      changed += rows.length;
    }
    return changed;
  }

  /**
   * Refuses `row` when the caller expected another version.
   *
   * @throws StaleVersionError when `expected` is given and the row's `version` differs.
   */
  private checkVersion(row: object, expected: number | undefined): void {
    if (expected === undefined) return;
    if ((row as { version?: unknown }).version !== expected)
      throw StaleVersionError.create({ model: this.model().name });
  }

  /**
   * Refuses `operation` on an `AppendOnly` model, whose rows are inserted and never changed.
   *
   * @throws AppendOnlyWriteError when the model is `AppendOnly`.
   */
  private refuseAppendOnly(operation: string): void {
    const model = this.model();
    if (isAppendOnly(model)) throw AppendOnlyWriteError.create({ model: model.name, operation });
  }

  /**
   * Refuses `operation` when `data` sets one of the model's system fields (`SYSTEM_FIELDS` of its traits) outside
   * `allowed`, and checks the metadata of a `HasMetadata` model.
   *
   * @throws SystemFieldWriteError naming the first such field.
   * @throws MetadataInvalidError when `data` sets metadata that is not a bounded string bag.
   */
  private refuseSystemFields(
    operation: string,
    data: object,
    allowed: readonly string[] = [],
  ): void {
    const model = this.model();
    const given = new Set(Object.keys(data));
    const field = systemFieldsOf(model).find((name) => given.has(name) && !allowed.includes(name));
    if (field !== undefined)
      throw SystemFieldWriteError.create({ model: model.name, field, operation });
    // A tree node changes parent only through `move`, which rewrites its subtree's paths with it.
    if (given.has("parentId") && TREE_MOVES.has(operation) && isTree(model))
      throw SystemFieldWriteError.create({ model: model.name, field: "parentId", operation });
    // Every write passes here, `updateWhere`'s native statement among them, which no subscriber sees.
    if (given.has("metadata") && hasMetadata(model))
      checkMetadata(model.name, (data as { metadata?: unknown }).metadata);
  }

  /** The keep-the-row policy of the model: its filter and field, or `undefined` for a hard delete. */
  private keptPolicy(): { readonly filter: string; readonly field: string } | undefined {
    const names = new Set(traitsOf(this.model()).map((trait) => trait.name));
    // SoftDeletes wins when a model has both: a delete is the shorter-lived one.
    for (const [filter, { trait, field }] of Object.entries(DELETE_FILTERS))
      if (names.has(trait)) return { filter, field };
    return undefined;
  }

  /**
   * Rewrites the `ltree` prefix `from` of `field` to `to` on every row at or below `from`, with `extra` set alongside,
   * in one parameterised native statement reported to the change feed: the step of `repath` and `move`.
   */
  private rewritePrefix(
    field: "scopePath" | "treePath",
    from: string,
    to: string,
    extra: Readonly<Record<string, unknown>> = {},
  ): Promise<number> {
    const em = this.em();
    const model = this.model();
    const column = quoteIdentifier(columnOf(em.getMetadata(model), field));
    // raw-sql: the ltree prefix rewrite (`<@`, `subpath`, `nlevel`) has no typed form; both paths are parameters. The
    // column is cast to ltree, so a `varchar` path column works as an `ltree` one does (the cast is a no-op there and
    // keeps its index), and the new path is assigned back through the string I/O cast either way. The moved node's
    // own row takes `to` itself: `subpath` refuses an offset equal to the path's length ("invalid positions").
    return this.watched(
      "updated",
      [field, ...Object.keys(extra)],
      filterOf({ $raw: raw(`${column}::ltree <@ ?::ltree`, [from]) } as Where<M>),
      (filter) =>
        em.nativeUpdate(
          model,
          filter as never,
          {
            ...stampFields(model, "update"),
            ...extra,
            [field]: raw(
              `case when ${column}::ltree = ?::ltree then ?::ltree ` +
                `else ?::ltree || subpath(${column}::ltree, nlevel(?::ltree)) end`,
              [from, to, to, from],
            ),
          } as never,
        ),
    );
  }

  /**
   * The quoted `tree_path` column of a `HasTree` model.
   *
   * @throws TypeError for any other model.
   */
  private treeColumn(): string {
    const model = this.model();
    if (!isTree(model))
      throw new TypeError(`${model.name} has no HasTree trait, so it is not a tree`);
    return quoteIdentifier(columnOf(this.em().getMetadata(model), "treePath"));
  }

  /**
   * The `treePath` of the visible record `id`.
   *
   * @throws NotFoundError when there is none.
   */
  private async treePathOf(id: string): Promise<string> {
    const [key = "id"] = this.em().getMetadata(this.model()).primaryKeys;
    const row = (await this.findOneOrFail({ [key]: id } as Where<M>)) as M & { treePath?: string };
    return row.treePath ?? "";
  }

  /** The visible rows whose `treePath` is related to record `id`'s by `operator`, itself left out, by path. */
  private async subtreeRead(id: string, operator: "@>" | "<@"): Promise<M[]> {
    const column = this.treeColumn();
    const path = await this.treePathOf(id);
    // raw-sql: the ltree ancestor and descendant operators have no typed form; the path is a parameter
    return this.find(
      {
        $raw: raw(`${column} ${operator} ?::ltree and ${column} <> ?::ltree`, [path, path]),
      } as unknown as Where<M>,
      { orderBy: { treePath: "asc" } } as unknown as FindOptions<M>,
    );
  }

  /** The filter and the ORM options of a read, with the delete filters a `DeletedReadOptions` turns off. */
  private async readOf<O extends { readonly filters?: unknown }>(
    where: Where<M>,
    options: (O & DeletedReadOptions) | undefined,
  ): Promise<[FilterQuery<M>, O | undefined]> {
    const visible = await visibleFilter(this.model(), where);
    if (options === undefined) return [visible, undefined];
    const { withDeleted, onlyDeleted, withArchived, onlyArchived, ...rest } = options;
    const off: Record<string, false> = {};
    const only: object[] = [];
    for (const [name, include, alone] of [
      ["deleted", withDeleted, onlyDeleted],
      ["archived", withArchived, onlyArchived],
    ] as const) {
      if (include !== true && alone !== true) continue;
      off[name] = false;
      if (alone === true) only.push({ [DELETE_FILTERS[name].field]: { $ne: null } });
    }
    if (Object.keys(off).length === 0) return [visible, rest as unknown as O];
    const held = rest.filters;
    const filters =
      held === false
        ? false
        : typeof held === "object" && held !== null && !Array.isArray(held)
          ? { ...held, ...off }
          : off;
    return [
      (only.length === 0 ? visible : { $and: [visible, ...only] }) as FilterQuery<M>,
      { ...rest, filters } as unknown as O,
    ];
  }

  /** One aggregate of `field`'s column over the visible rows matching `where`, as a number (0 for no row). */
  private async aggregate(
    expression: (column: string) => string,
    field: string,
    where: Where<M>,
  ): Promise<number> {
    const em = await settled(this.em());
    const model = this.model();
    const column = `row.${quoteIdentifier(columnOf(em.getMetadata(model), field))}`;
    const row = (await em
      .createQueryBuilder(model, "row")
      .select(raw(`${expression(column)} as total`))
      .where((await visibleFilter(model, where)) as QBFilterQuery<M>)
      .execute("get")) as Record<string, unknown> | undefined;
    return Number(row?.["total"] ?? 0);
  }

  /** Runs a native write of this service's model through `watchedNativeWrite`. */
  private watched(
    kind: NativeWrite["kind"],
    fields: readonly string[],
    filter: object,
    write: (filter: object) => Promise<number>,
    filters?: Readonly<Record<string, boolean>>,
  ): Promise<number> {
    return watchedNativeWrite(
      {
        em: this.em(),
        model: this.model(),
        kind,
        fields,
        filter,
        ...(filters === undefined ? {} : { filters }),
      },
      write,
    );
  }

  /** Reports a native write whose ids are already known to the connected watcher, when it watches the model. */
  private async report(write: NativeWrite): Promise<void> {
    const watcher = NATIVE_WRITE_HOST.watcher;
    if (write.ids.length > 0 && watcher?.watches(write.model) === true)
      await watcher.written(write);
  }
}
