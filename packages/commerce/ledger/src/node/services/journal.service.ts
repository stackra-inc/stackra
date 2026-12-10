/**
 * Stackra file contract:
 * Purpose: `Journal<M>`, the double-entry arithmetic every ledger shares, over one append-only entry model: append once
 *          per (account, reference), the balance as the sum of an account's entries, a debit refused below a balance
 *          floor, set-based reversal cut at the floor, balanced multi-line postings, and a posting's lines read back by
 *          reference. Every sum that decides something (a posting's balance, an account's net, a floor check, a
 *          reversal's cut) is exact, in BigInt, so it never rounds past 2^53 (STA-2887). A model that names a currency field has every entry and posting in one ISO
 *          4217 currency and every balance per currency (ADR 0220). A model that lists `extra` fields has them written
 *          from each entry's `extra` and read back beside the journal's own five, and a reversal keeps its original's.
 * Boundary: a service over the model's repository; it writes no SQL. Rows are inserted, never updated: the model must
 *           carry `AppendOnly`, and a correction is a reversal. Every write that lowers a balance holds its account's
 *           lock from `Locks` (a transaction-level advisory lock on Postgres, so it lasts until the caller commits), so
 *           concurrent debits of one account serialise and each sees the one before; a write that only raises a
 *           balance takes none. Everything runs in the caller's transaction and scope session, so the row-level
 *           security of the model's table applies and the journal adds no scope filter of its own. The idempotency key
 *           is the model's unique index over its scope column, account and reference, which the model declares. The
 *           model comes from `journalOf(Model)`, the token gen wires for a `Journal<Model>` parameter; the platform
 *           name keeps no `Service` suffix (as `Locks` and `GraphQuery`). Every write that changed the ledger (a
 *           posting, an entry, a set of reversals) is counted and audited as `ledger.posted` (STA-3958) through the
 *           ports of the optional `container`, each only when bound: inside the caller's transaction and fail closed,
 *           so the entry joins the tenant's audit hash chain (or the outbox) with the write, or the write rolls back.
 *           The tenant and actor are the running call's; a duplicate or a floor refusal writes nothing, so it audits
 *           nothing.
 * Runtime: node
 * Governing contract: ADR 0220 (decisions 4 and 5); ADR 0149 (decisions 1 and 2); ADR 0097 (decision 5.3); ADR 0294
 *                     (decisions 16, 17 and 25); ADR 0305 (rule 5: partner by type argument); STA-1240 (lines by
 *                     reference); ADR 0212 (decisions 3 and 4, as amended 9 Dec 2026 by STA-3958: postings are audited
 *                     on the tenant's chain in the same transaction).
 */
import { recordAuditEvent } from "@stackra/actions";
import { Service } from "@stackra/container";
import type { AnyClass, Container } from "@stackra/container";
import { SortDirection } from "@stackra/contracts";
import { repositoryOf, UniqueViolation } from "@stackra/database";
import type { Repository } from "@stackra/database";
import type { Where } from "@stackra/database/contracts";
import type { Locks } from "@stackra/locking";
import { traitsOf } from "@stackra/model";
import type { CurrencyCode } from "@stackra/money";

import { JOURNAL_FIELDS } from "#node/constants/journal-fields.constant";
import { JOURNAL_LOCK_TTL } from "#node/constants/journal-lock-ttl.constant";
import { LEDGER_POSTED } from "#node/constants/ledger-posted-audit-event.constant";
import { Journaled } from "#core/decorators/journaled.decorator";
import { UnbalancedPostingError } from "#core/errors/unbalanced-posting.error";
import type { JournalEntry } from "#core/types/journal-entry.type";
import type { JournalLine } from "#core/types/journal-line.type";
import type { JournalWrite } from "#core/types/journal-write.type";

/** The model's field of each journal name, and its default floor. */
type Fields = Readonly<Record<keyof typeof JOURNAL_FIELDS, string>> & {
  readonly floor?: number | undefined;
  readonly currency?: string | undefined;
  readonly extra?: readonly string[] | undefined;
};

/** The shape of an ISO 4217 alphabetic code. */
const CURRENCY_CODE = /^[A-Z]{3}$/;

/** Written now. */
const WRITTEN: JournalWrite = Object.freeze({ written: true, belowFloor: false });

/** Not written: the reference was already applied. */
const NOT_WRITTEN: JournalWrite = Object.freeze({ written: false, belowFloor: false });

/** Not written: a balance would have gone below its floor. */
const BELOW_FLOOR: JournalWrite = Object.freeze({ written: false, belowFloor: true });

/** Refuses an amount that is not a whole number of units, so a float never reaches a ledger (ADR 0220). */
function assertAmount(amount: number): void {
  if (!Number.isSafeInteger(amount))
    throw new RangeError(
      `A journal amount is a safe integer of points or minor units, not ${amount}`,
    );
}

/**
 * The currency an entry is written in: its own when the model has a currency field, undefined when it has none.
 *
 * @throws RangeError when the model has a currency field and the entry's currency is not an ISO 4217 code.
 * @throws TypeError when the entry names a currency the model has no field for.
 */
function currencyOf(entry: { readonly currency?: string }, fields: Fields): string | undefined {
  if (fields.currency === undefined) {
    if (entry.currency !== undefined)
      throw new TypeError(
        "A journal entry names a currency, but its model's @Journaled has no currency field",
      );
    return undefined;
  }
  if (entry.currency === undefined || !CURRENCY_CODE.test(entry.currency))
    throw new RangeError(`A journal entry names an ISO 4217 currency code, not ${entry.currency}`);
  return entry.currency;
}

/**
 * The extra fields of `entry` under the model's names.
 *
 * @throws TypeError when `entry.extra` names a field the model's `@Journaled({ extra })` does not list.
 */
function extraOf(entry: { readonly extra?: object }, fields: Fields): Record<string, unknown> {
  if (entry.extra === undefined) return {};
  const listed = new Set(fields.extra ?? []);
  const unlisted = Object.keys(entry.extra).filter((field) => !listed.has(field));
  if (unlisted.length > 0)
    throw new TypeError(
      `A journal entry names extra fields its model's @Journaled({ extra }) does not list: ${unlisted.join(", ")}`,
    );
  return { ...entry.extra };
}

/**
 * The floor a write keeps: the call's (`null` lifts it), else the model's default; undefined for none.
 *
 * @throws RangeError when the floor is not a safe integer: it is compared with a balance of whole units (ADR 0220).
 */
function floorOf(option: number | null | undefined, fields: Fields): number | undefined {
  const floor = option === null ? undefined : (option ?? fields.floor);
  if (floor !== undefined && !Number.isSafeInteger(floor))
    throw new RangeError(
      `A journal floor is a safe integer of points or minor units, not ${floor}`,
    );
  return floor;
}

/**
 * A balance read as a `number`, exactly, for a floor decision.
 *
 * @throws RangeError when the balance is not a safe integer: the sum may already have rounded on the way out of the
 *         repository, so a floor compared with it could be crossed by a unit; the write is refused, not guessed
 *         (STA-2887, ADR 0220).
 */
function exactBalance(balance: number): bigint {
  if (!Number.isSafeInteger(balance))
    throw new RangeError(
      `A journal balance of ${balance} is beyond the safe-integer limit, so a floor cannot be checked exactly`,
    );
  return BigInt(balance);
}

/**
 * Whether `balance` moved by `change` ends below `floor`, compared exactly: a `number` sum rounds past 2^53, so a
 * debit beside a large balance or net could cross a floor by a unit (STA-2887).
 *
 * @throws RangeError when the balance is not a safe integer (see `exactBalance`).
 */
function endsBelow(balance: number, change: bigint, floor: number): boolean {
  return exactBalance(balance) + change < BigInt(floor);
}

/** A filter of the model under its own field names. */
function whereOf<M extends object>(filter: Record<string, unknown>): Where<M> {
  // reason: the keys are the model's field names, read from its facet at run time; gen checks them against the model
  return filter as unknown as Where<M>;
}

/** The model row of `entry`, under the model's field names. */
function rowOf<M extends object>(
  entry: JournalEntry<M>,
  fields: Fields,
): Parameters<Repository<M>["insert"]>[0] {
  const row = {
    [fields.account]: entry.account,
    [fields.amount]: entry.amount,
    [fields.kind]: entry.kind,
    [fields.reference]: entry.reference,
    [fields.at]: entry.at,
    ...(fields.currency === undefined ? {} : { [fields.currency]: entry.currency }),
    ...extraOf(entry, fields),
  };
  // reason: as in `whereOf`, the keys are the model's field names read at run time
  return row as unknown as Parameters<Repository<M>["insert"]>[0];
}

/** The journal entry of a model row. */
function entryOf<M extends object>(row: object, fields: Fields): JournalEntry<M> {
  const record = row as Record<string, unknown>;
  const extra = Object.fromEntries(
    (fields.extra ?? [])
      .filter((field) => record[field] !== undefined && record[field] !== null)
      .map((field) => [field, record[field]]),
  );
  return {
    account: String(record[fields.account]),
    amount: Number(record[fields.amount]),
    kind: record[fields.kind] as JournalEntry<M>["kind"],
    reference: String(record[fields.reference]),
    at: record[fields.at] as Date,
    // reason: the stored column is text; `currencyOf` checked the code on the way in
    ...(fields.currency === undefined
      ? {}
      : { currency: String(record[fields.currency]) as CurrencyCode }),
    // reason: the keys are the model's listed field names, read from its facet at run time
    ...(Object.keys(extra).length === 0
      ? {}
      : { extra: extra as NonNullable<JournalEntry<M>["extra"]> }),
  };
}

/**
 * The journal over the entry model `M`.
 *
 * @example
 * export class PostgresLoyaltyLedgerDriver extends Driver(LoyaltyLedger) {
 *   constructor(private readonly journal: Journal<LedgerEntry>) {
 *     super();
 *   }
 *
 *   async debit(entry: PointsEntry): Promise<DebitOutcome> {
 *     const { written, belowFloor } = await this.journal.append({ account: entry.memberId, amount: entry.points, ... }, { floor: 0 });
 *     ...
 *   }
 * }
 */
export abstract class Journal<M extends object> extends Service {
  /** The entry model; the class `journalOf(Model)` makes sets it. */
  protected abstract readonly model: AnyClass<M>;

  /** The account locks. */
  private readonly locks: Locks;

  /** Where a posting's optional `Metrics`, `AuditTrail` and running call are read from, when bound. */
  private readonly container: Container | undefined;

  /**
   * @param locks - the server's named locks; a write that lowers a balance holds its account's.
   * @param container - where a posting's counter and audit ports are read from, each only when bound (STA-3958); a
   *   test may leave it out, and a posting is then audited nowhere.
   */
  constructor(locks: Locks, container?: Container) {
    super();
    this.locks = locks;
    this.container = container;
  }

  /**
   * The balance of `query.account`: the sum of its entries' amounts; zero when it has none.
   *
   * @param query - the account, the currency when the model has a currency field (balances are per currency, so a
   *                sum never mixes two), and the integer field to sum when it is not the journal's amount (a
   *                base-currency amount kept beside the transaction amount, ADR 0220 decision 1).
   * @throws TypeError when the model has a currency field and no currency is given, or has none and one is.
   */
  async balance(query: {
    readonly account: string;
    readonly currency?: string | undefined;
    readonly amount?: { [K in keyof M]-?: M[K] extends number ? K : never }[keyof M] & string;
  }): Promise<number> {
    const fields = this.fields();
    if ((fields.currency === undefined) !== (query.currency === undefined))
      throw new TypeError(
        `${this.model.name}'s balance is per currency exactly when its @Journaled names a currency field`,
      );
    return this.entries().sum(
      query.amount ?? fields.amount,
      whereOf<M>({
        [fields.account]: query.account,
        ...(fields.currency === undefined ? {} : { [fields.currency]: query.currency }),
      }),
    );
  }

  /** The entry under (`query.account`, `query.reference`), or null when there is none. */
  async find(query: {
    readonly account: string;
    readonly reference: string;
  }): Promise<JournalEntry<M> | null> {
    const fields = this.fields();
    const row = await this.entries().findOne(
      whereOf<M>({ [fields.account]: query.account, [fields.reference]: query.reference }),
    );
    return row === null ? null : entryOf<M>(row, fields);
  }

  /**
   * Every entry under `reference`, on any account, in the order written (time, then account): a posting's lines, so a
   * caller can tell a retried posting from a new one before checking a cap or a limit. Empty when none was written.
   */
  async lines(reference: string): Promise<JournalEntry<M>[]> {
    const fields = this.fields();
    const rows = await this.entries().find(
      whereOf<M>({ [fields.reference]: reference }),
      // reason: the order keys are the model's field names read at run time
      {
        orderBy: { [fields.at]: SortDirection.Asc, [fields.account]: SortDirection.Asc },
      } as unknown as Parameters<Repository<M>["find"]>[1],
    );
    return rows.map((row) => entryOf<M>(row, fields));
  }

  /**
   * Appends `entry` once per (account, reference). A write that lowers the balance holds the account's lock and is
   * refused, changing nothing, when it would leave the balance below the floor; a write that raises it is never
   * refused by a floor.
   *
   * @param options - `floor` overrides the model's default floor for this call; `null` lifts it.
   * @returns `written` false when the pair was already applied; `belowFloor` true when the floor refused it.
   * @throws RangeError when the amount or the floor is not a safe integer, when a floored debit meets a balance that is
   *         not one, or when the currency is not an ISO 4217 code.
   * @throws TypeError when the currency is named and the model has no currency field, or the reverse, or when `extra`
   *         names a field the model's `@Journaled({ extra })` does not list.
   * @throws LockUnavailableError when another write held the account for the whole wait.
   */
  async append(
    entry: JournalEntry<M>,
    options: { readonly floor?: number | null } = {},
  ): Promise<JournalWrite> {
    assertAmount(entry.amount);
    const fields = this.fields();
    const currency = currencyOf(entry, fields);
    extraOf(entry, fields); // refuse an unlisted extra field before any lock or read
    if (entry.amount >= 0) {
      if (!(await this.insertOnce(entry, fields))) return NOT_WRITTEN;
      await this.posted("entry", [entry]);
      return WRITTEN;
    }
    const floor = floorOf(options.floor, fields);
    return this.locked([entry.account], async () => {
      if ((await this.find(entry)) !== null) return NOT_WRITTEN;
      if (
        floor !== undefined &&
        endsBelow(
          await this.balance({ account: entry.account, currency }),
          BigInt(entry.amount),
          floor,
        )
      )
        return BELOW_FLOOR;
      if (!(await this.insertOnce(entry, fields))) return NOT_WRITTEN;
      await this.posted("entry", [entry]);
      return WRITTEN;
    });
  }

  /**
   * Reverses, in one locked step, every entry of `where.account` that matches and is not reversed yet, oldest first.
   * Each reversal is a new entry of `reversal.kind` with the opposite amount, at `reversal.at`, under the original's
   * reference prefixed by `reversal.referencePrefix`, so repeating the call reverses nothing more and an entry that is
   * itself a reversal is never reversed. With a floor, a reversal that lowers the balance is cut so the balance stops
   * at the floor (to zero when nothing is left above it), and the cut reversal is still written, so the entry counts
   * as handled and a later call never takes the rest.
   *
   * @param where - the account, and optionally the kind and an instant the entries' `at` must be before.
   * @param reversal - the reversals' kind, reference prefix and time; `floor` as in `append`.
   * @returns the entries reversed, each with `amount` the part of it that was reversed, in the original's sign.
   * @throws RangeError when the floor is not a safe integer, or, with a floor, when the account's balance is not one.
   * @throws LockUnavailableError when another write held the account for the whole wait.
   */
  async reverseWhere(
    where: {
      readonly account: string;
      readonly kind?: JournalEntry<M>["kind"];
      readonly before?: Date;
    },
    reversal: {
      readonly kind: JournalEntry<M>["kind"];
      readonly referencePrefix: string;
      readonly at: Date;
      readonly floor?: number | null;
    },
  ): Promise<JournalEntry<M>[]> {
    const fields = this.fields();
    const floor = floorOf(reversal.floor, fields);
    return this.locked([where.account], async () => {
      const rows = await this.entries().find(
        whereOf<M>({
          [fields.account]: where.account,
          ...(where.kind === undefined ? {} : { [fields.kind]: where.kind }),
          ...(where.before === undefined ? {} : { [fields.at]: { $lt: where.before } }),
        }),
        // reason: the order keys are the model's field names read at run time
        {
          orderBy: { [fields.at]: SortDirection.Asc, [fields.reference]: SortDirection.Asc },
        } as unknown as Parameters<Repository<M>["find"]>[1],
      );
      const candidates = rows
        .map((row) => entryOf<M>(row, fields))
        .filter((entry) => !entry.reference.startsWith(reversal.referencePrefix));
      const references = candidates.map((entry) => reversal.referencePrefix + entry.reference);
      const applied =
        references.length === 0
          ? []
          : await this.entries().find(
              whereOf<M>({
                [fields.account]: where.account,
                [fields.reference]: { $in: references },
              }),
            );
      const done = new Set(applied.map((row) => entryOf<M>(row, fields).reference));
      // Kept exact: a `number` running balance rounds past 2^53 and then cut a later reversal short (STA-2887).
      const balances = new Map<string | undefined, bigint>();
      const reversed: JournalEntry<M>[] = [];
      for (const entry of candidates) {
        const reference = reversal.referencePrefix + entry.reference;
        if (done.has(reference)) continue;
        const full = BigInt(-entry.amount);
        const balance =
          balances.get(entry.currency) ??
          (floor === undefined
            ? 0n
            : exactBalance(
                // oxlint-disable-next-line no-await-in-loop -- read once per currency, before its first reversal
                await this.balance({ account: where.account, currency: entry.currency }),
              ));
        const room = floor === undefined ? undefined : BigInt(floor) - balance;
        const cut =
          room === undefined || full >= 0n ? full : room > 0n ? 0n : full > room ? full : room;
        // the cut lies between the reversal and zero, so it is a safe integer again
        const amount = Number(cut);
        // oxlint-disable-next-line no-await-in-loop -- each reversal is cut against the balance the one before left
        await this.entries().insert(
          rowOf<M>(
            {
              account: where.account,
              amount,
              kind: reversal.kind,
              reference,
              at: reversal.at,
              ...(entry.currency === undefined ? {} : { currency: entry.currency }),
              ...(entry.extra === undefined ? {} : { extra: entry.extra }),
            },
            fields,
          ),
        );
        balances.set(entry.currency, balance + cut);
        reversed.push({ ...entry, amount: -amount || 0 }); // `|| 0`: a cut-to-nothing reversal reports 0, never -0
      }
      if (reversed.length > 0)
        await this.posted(
          "reversal",
          reversed.map((entry) => ({
            ...entry,
            amount: -entry.amount || 0,
            kind: reversal.kind,
            reference: reversal.referencePrefix + entry.reference,
            at: reversal.at,
          })),
        );
      return reversed;
    });
  }

  /**
   * Posts a balanced entry in one locked step: every line on its own account, or none. The lines sum to zero and are
   * at least two; when any line's (account, reference) pair was already applied the whole posting is a duplicate. A
   * line's account that the posting lowers keeps the line's floor (the model's default when the line gives none).
   *
   * @returns `written` false when a pair was already applied; `belowFloor` true when an account would end below its
   *          floor; either way nothing was written.
   * @throws UnbalancedPostingError when the lines do not sum to exactly zero (summed without rounding), are fewer than
   *         two, or are not in one currency (a model with a currency field: every line names an ISO 4217 code and they
   *         all match).
   * @throws TypeError when two lines share an (account, reference) pair.
   * @throws RangeError when an amount or a line's floor is not a safe integer, or when a floored account it lowers has a
   *         balance that is not one.
   * @throws TypeError when a line's `extra` names a field the model's `@Journaled({ extra })` does not list.
   * @throws LockUnavailableError when another write held an account for the whole wait.
   */
  async post(lines: readonly JournalLine<M>[]): Promise<JournalWrite> {
    for (const line of lines) assertAmount(line.amount);
    const fields = this.fields();
    for (const line of lines) extraOf(line, fields);
    const floors = lines.map((line) => floorOf(line.floor, fields));
    const currencies = [...new Set(lines.map((line) => currencyOf(line, fields)))];
    // Summed in BigInt: a floating-point sum of safe integers rounds once it passes 2^53, so lines off by one unit
    // beside an amount near the limit summed to zero and an unbalanced posting was written (STA-2887).
    const exact = lines.reduce((sum, line) => sum + BigInt(line.amount), 0n);
    const total = Number(exact);
    if (currencies.length > 1)
      throw UnbalancedPostingError.create({
        lines: lines.length,
        total,
        currencies: currencies.map(String),
      });
    if (lines.length < 2 || exact !== 0n)
      throw UnbalancedPostingError.create({ lines: lines.length, total });
    const pairs = new Set(lines.map((line) => JSON.stringify([line.account, line.reference])));
    if (pairs.size !== lines.length)
      throw new TypeError("Journal.post: two lines share an account and a reference");
    return this.locked(
      lines.map((line) => line.account),
      async () => {
        const applied = await this.entries().count(
          whereOf<M>({
            $or: lines.map((line) => ({
              [fields.account]: line.account,
              [fields.reference]: line.reference,
            })),
          }),
        );
        if (applied > 0) return NOT_WRITTEN;
        // Each account's net, exact: two debits of one account beside the safe-integer limit summed in `number`
        // rounded by a unit and let the posting cross the account's floor (STA-2887).
        const change = new Map<string, bigint>();
        for (const line of lines)
          change.set(line.account, (change.get(line.account) ?? 0n) + BigInt(line.amount));
        for (const [index, line] of lines.entries()) {
          const floor = floors[index];
          const net = change.get(line.account) ?? 0n;
          if (floor === undefined || net >= 0n) continue;
          if (
            endsBelow(
              // oxlint-disable-next-line no-await-in-loop -- one balance read per lowered account, on the caller's connection
              await this.balance({ account: line.account, currency: line.currency }),
              net,
              floor,
            )
          )
            return BELOW_FLOOR;
        }
        for (const line of lines)
          // oxlint-disable-next-line no-await-in-loop -- the lines are written in order on the caller's connection
          await this.entries().insert(rowOf<M>(line, fields));
        await this.posted("posting", lines);
        return WRITTEN;
      },
    );
  }

  /** The repository of the entry model; a subclass may keep the entries elsewhere (a test's memory store). */
  protected entries(): Repository<M> {
    // reason: repositoryOf's token is a concrete CrudService subclass without constructor parameters, typed as the
    // abstract class every token is
    const Token = repositoryOf(this.model) as unknown as new () => Repository<M>;
    return new Token();
  }

  /**
   * The model's field map and default floor.
   *
   * @throws TypeError when the model does not carry `AppendOnly`: a ledger's entries are never updated (ADR 0220).
   */
  private fields(): Fields {
    if (!traitsOf(this.model).some((trait) => trait.name === "append_only"))
      throw new TypeError(
        `${this.model.name} is a journal's entry model, so it carries the AppendOnly trait`,
      );
    return { ...JOURNAL_FIELDS, ...Journaled.on(this.model) };
  }

  /** Runs `work` holding the lock of every account in `accounts`. */
  private locked<T>(accounts: readonly string[], work: () => Promise<T>): Promise<T> {
    return this.locks.with(
      accounts.map((account) => `ledger.journal:${this.model.name}:${account}`),
      JOURNAL_LOCK_TTL,
      () => work(),
    );
  }

  /** Inserts `entry` now; false, changing nothing, when its (account, reference) pair is already applied. */
  private async insertOnce(entry: JournalEntry<M>, fields: Fields): Promise<boolean> {
    try {
      await this.entries().insert(rowOf<M>(entry, fields));
      return true;
    } catch (error) {
      // the insert ran in its own savepoint, so the caller's transaction still serves the check
      if (error instanceof UniqueViolation && (await this.find(entry)) !== null) return false;
      throw error;
    }
  }

  /**
   * Counts and audits one write that changed the ledger (`ledger.posted`, STA-3958): the model, the write's shape and
   * each line's account, amount, kind, reference and currency. Fail closed, in the caller's transaction: a write whose
   * evidence is refused rejects and rolls back with it (ADR 0212 decision 4). The entry takes the running call's
   * tenant and actor, so it joins that tenant's hash chain.
   */
  private async posted(
    shape: "posting" | "entry" | "reversal",
    lines: readonly JournalEntry<M>[],
  ): Promise<void> {
    const model = this.model.name;
    const currency = lines.find((line) => line.currency !== undefined)?.currency;
    await recordAuditEvent(
      this.container,
      {
        event: LEDGER_POSTED,
        source: this.constructor as AnyClass,
        outcome: "ok",
        fields: {
          model,
          shape,
          ...(currency === undefined ? {} : { currency }),
          lines: lines.map((line) => ({
            account: line.account,
            amount: line.amount,
            kind: String(line.kind),
            reference: line.reference,
          })),
        },
        labels: { model, shape },
      },
      { failClosed: true },
    );
  }
}
