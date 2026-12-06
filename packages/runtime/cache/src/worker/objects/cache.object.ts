/**
 * Stackra file contract:
 * Purpose: `CacheObject`, the Durable Object class behind the `durable_object` cache driver: one shard of cache entries
 *          and tag sets in transactional storage, answering `get`, `put`, `add`, `forget`, `keys`, `tag`, `tagged` and
 *          `forgetTag` requests over `fetch` (JSON in, JSON out; `CACHE_OBJECT_REQUEST_SCHEMA`), with records that
 *          stopped living reclaimed on its alarm.
 * Boundary: the generated Workers entry re-exports it and Runway binds it when config selects the driver (gen's
 *           `WORKER_DURABLE_OBJECT_CLASSES`). Requests to one object run one at a time, and `add` and `tag` read and
 *           write in one storage transaction, so `add` is a real set-if-absent. Keys arrive already behind the
 *           driver's namespace (the call's scope when config `cache.namespace` is `scope`), so a shard never mixes two
 *           scopes under one key. Each record's lifetime is on the runtime's `Date.now()` (overridable by a subclass in
 *           tests) and only reclaims space: a dead record reads as absent, and the alarm deletes dead records a page
 *           at a time and is set again for the next one to die, at most once a minute (`SWEEP_EVERY_MS`), so short
 *           lifetimes never make it page through the shard over and over. Every listing (`keys`, `tagged`,
 *           `forgetTag`, the sweep) reads a page of 128 records at a time, so a shard of many or large entries stays
 *           inside an object's memory. Freshness stays the driver's, from the envelope in the
 *           text. A malformed request is a 400 naming the bad fields, never their values; a method other than POST is
 *           a 405; a storage failure rejects `fetch`, so the runtime answers 500 and the driver throws.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150 (decisions 1, 2 and 4).
 */
import { CACHE_OBJECT_REQUEST_SCHEMA } from "#worker/constants/cache-object-request-schema.constant";
import type { CacheObjectRecord } from "#worker/types/cache-object-record.type";
import type { CacheObjectReply } from "#worker/types/cache-object-reply.type";
import type { CacheObjectRequest } from "#worker/types/cache-object-request.type";
import type { CacheObjectState } from "#worker/types/cache-object-state.type";

/** The storage prefix of every entry. */
const ENTRY_PREFIX = "e:";

/** The storage prefix of every set membership. */
const SET_PREFIX = "s:";

/** The most keys one storage delete takes (the runtime's batch limit). */
const DELETE_BATCH = 128;

/**
 * How many records one page of a listing reads (the sweep, `keys`, `tagged`, `forgetTag`). A listing reads each
 * record's value too, so a small page keeps a shard of large entries far inside an object's memory; one page
 * is also one runtime delete batch, so `forgetTag` deletes a page in one call.
 */
const LIST_PAGE = DELETE_BATCH;

/**
 * The shortest time between two sweeps. A dead record already reads as absent, so the sweep only reclaims space; without
 * this floor every short-lived write would pull the alarm in and each alarm would page through the whole shard. The
 * object is built by the runtime from its state alone (it never sees the app's config), so this is a constant.
 */
const SWEEP_EVERY_MS = 60_000;

/** The storage key of the entry under `key`. */
const entryKey = (key: string): string => ENTRY_PREFIX + key;

/** The storage prefix of the members of `set`; the encoding keeps `/` the only separator. */
const setPrefix = (set: string): string => `${SET_PREFIX}${encodeURIComponent(set)}/`;

/** A JSON answer with `status`. */
const answer = (status: number, body: unknown): Response => Response.json(body, { status });

/**
 * One shard of cache entries.
 *
 * @example
 * // .stackra/entry/worker.ts
 * export { CacheObject } from "@stackra/cache/worker";
 */
export class CacheObject {
  /** The runtime's object state (transactional storage and alarms). */
  protected readonly state: CacheObjectState;

  /**
   * @param state - the runtime's object state.
   * @param _env - the Worker's bindings (unused: a cache shard reads nothing but its own storage).
   */
  constructor(state: CacheObjectState, _env: unknown) {
    this.state = state;
  }

  /**
   * Answers one cache request.
   *
   * @returns 200 with a `CacheObjectReply`; 400 for a body that is not a cache request; 405 for a method other than POST.
   */
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST")
      return answer(405, { error: "A CacheObject answers POST requests only" });
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return answer(400, { error: "The body of a cache request is JSON" });
    }
    const parsed = CACHE_OBJECT_REQUEST_SCHEMA.safeParse(body);
    if (!parsed.success) {
      // Field paths only: an answer never echoes a key or a cached value.
      const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "(body)");
      return answer(400, { error: `Not a cache request: ${[...new Set(fields)].join(", ")}` });
    }
    return answer(200, await this.handle(parsed.data));
  }

  /**
   * The alarm handler: deletes every entry and membership that stopped living, a page of the listing at a time, then
   * sets the alarm for the next one to stop, if any record remains. A record written again since the listing is kept:
   * the delete re-reads it in its transaction.
   */
  async alarm(): Promise<void> {
    const now = this.now();
    /** The first death among the records that still live, or infinity when none does. */
    const soonest = { at: Number.POSITIVE_INFINITY };
    for (const prefix of [ENTRY_PREFIX, SET_PREFIX])
      // oxlint-disable-next-line no-await-in-loop -- entries, then memberships, each a page at a time
      await this.eachPage(prefix, async (page) => {
        const lapsed: string[] = [];
        for (const [name, record] of page) {
          if (record.expiresAt <= now) lapsed.push(name);
          else soonest.at = Math.min(soonest.at, record.expiresAt);
        }
        await this.sweep(lapsed, now);
      });
    if (Number.isFinite(soonest.at))
      await this.state.storage.setAlarm(Math.max(soonest.at, now + SWEEP_EVERY_MS));
  }

  /** The current instant in epoch milliseconds; a test subclass may move it. */
  protected now(): number {
    return Date.now();
  }

  /** Runs one well-formed request. */
  private handle(request: CacheObjectRequest): Promise<CacheObjectReply> {
    switch (request.op) {
      case "get": {
        return this.read(request.key);
      }
      case "put": {
        return this.put(request.key, request.text, request.ttlMs);
      }
      case "add": {
        return this.add(request.key, request.text, request.ttlMs);
      }
      case "forget": {
        return this.forget(request.keys);
      }
      case "keys": {
        return this.keys(request.prefix);
      }
      case "tag": {
        return this.tag(request.set, request.member, request.ttlMs);
      }
      case "tagged": {
        return this.tagged(request.set);
      }
      case "forgetTag": {
        return this.forgetTag(request.set);
      }
    }
  }

  /** The text living under `key`, or `null`. */
  private async read(key: string): Promise<CacheObjectReply> {
    const record = await this.state.storage.get<CacheObjectRecord>(entryKey(key));
    return { text: this.lives(record) ? (record.text ?? null) : null };
  }

  /** Stores `text` under `key` for `ttlMs`, replacing what was there. */
  private async put(key: string, text: string, ttlMs: number): Promise<CacheObjectReply> {
    const expiresAt = this.now() + ttlMs;
    const record: CacheObjectRecord = { text, expiresAt };
    await this.state.storage.put(entryKey(key), record);
    await this.wakeBy(expiresAt);
    return {};
  }

  /** Stores `text` under `key` for `ttlMs` only when nothing lives there, in one transaction. */
  private async add(key: string, text: string, ttlMs: number): Promise<CacheObjectReply> {
    const now = this.now();
    const expiresAt = now + ttlMs;
    const added = await this.state.storage.transaction(async (txn) => {
      const current = await txn.get<CacheObjectRecord>(entryKey(key));
      if (current !== undefined && current.expiresAt > now) return false;
      const record: CacheObjectRecord = { text, expiresAt };
      await txn.put(entryKey(key), record);
      return true;
    });
    if (added) await this.wakeBy(expiresAt);
    return { added };
  }

  /**
   * Runs `visit` on each page of the records whose storage key starts with `prefix`, in key order, one page in memory
   * at a time. A page is read after `visit` of the one before it finished, so `visit` may delete what it was given.
   */
  private async eachPage(
    prefix: string,
    visit: (page: ReadonlyMap<string, CacheObjectRecord>) => Promise<void> | void,
  ): Promise<void> {
    let after: string | undefined;
    for (;;) {
      // oxlint-disable-next-line no-await-in-loop -- one page at a time keeps a large shard's listing in bounded memory
      const page = await this.state.storage.list<CacheObjectRecord>({
        prefix,
        limit: LIST_PAGE,
        ...(after === undefined ? {} : { startAfter: after }),
      });
      // oxlint-disable-next-line no-await-in-loop -- the page is handled before the next one is read
      await visit(page);
      if (page.size < LIST_PAGE) return;
      after = [...page.keys()].at(-1);
    }
  }

  /** The storage keys under `prefix` whose record still lives, without their prefix, in key order. */
  private async liveNames(prefix: string): Promise<string[]> {
    const names: string[] = [];
    await this.eachPage(prefix, (page) => {
      for (const [name, record] of page)
        if (this.lives(record)) names.push(name.slice(prefix.length));
    });
    return names;
  }

  /** Drops each of `keys`. */
  private async forget(keys: readonly string[]): Promise<CacheObjectReply> {
    await this.state.storage.delete(keys.map(entryKey));
    return {};
  }

  /** The live keys starting with `prefix`, in key order. */
  private async keys(prefix: string): Promise<CacheObjectReply> {
    const names = await this.liveNames(entryKey(prefix));
    // `liveNames` strips the whole listed prefix; the key is the part after `e:`, so the caller's prefix goes back on.
    return { keys: names.map((rest) => prefix + rest) };
  }

  /** Adds `member` to `set`, kept at least `ttlMs` (a longer lifetime it already has stays). */
  private async tag(set: string, member: string, ttlMs: number): Promise<CacheObjectReply> {
    const name = setPrefix(set) + member;
    const wanted = this.now() + ttlMs;
    const expiresAt = await this.state.storage.transaction(async (txn) => {
      const current = await txn.get<CacheObjectRecord>(name);
      const record: CacheObjectRecord = { expiresAt: Math.max(current?.expiresAt ?? 0, wanted) };
      await txn.put(name, record);
      return record.expiresAt;
    });
    await this.wakeBy(expiresAt);
    return {};
  }

  /** The live members of `set`, in key order. */
  private async tagged(set: string): Promise<CacheObjectReply> {
    return { members: await this.liveNames(setPrefix(set)) };
  }

  /** Drops every membership of `set`, a page (at most one runtime delete batch) at a time. */
  private async forgetTag(set: string): Promise<CacheObjectReply> {
    await this.eachPage(setPrefix(set), async (page) => {
      if (page.size > 0) await this.state.storage.delete([...page.keys()]);
    });
    return {};
  }

  /** Deletes each of `names` that is still dead at `now`, in transactions of at most one runtime batch. */
  private async sweep(names: readonly string[], now: number): Promise<void> {
    for (let start = 0; start < names.length; start += DELETE_BATCH) {
      const batch = names.slice(start, start + DELETE_BATCH);
      // oxlint-disable-next-line no-await-in-loop -- one transaction per batch keeps each inside the runtime's limits
      await this.state.storage.transaction(async (txn) => {
        const records = await Promise.all(batch.map((name) => txn.get<CacheObjectRecord>(name)));
        const still = batch.filter((_name, index) => {
          const record = records[index];
          return record !== undefined && record.expiresAt <= now;
        });
        if (still.length > 0) await txn.delete(still);
      });
    }
  }

  /** Whether `record` still lives now. */
  private lives(record: CacheObjectRecord | undefined): record is CacheObjectRecord {
    return record !== undefined && record.expiresAt > this.now();
  }

  /**
   * Makes sure the alarm fires no later than `at` (or `SWEEP_EVERY_MS` from now, whichever is later), so a record nobody
   * reads again is still reclaimed.
   */
  private async wakeBy(at: number): Promise<void> {
    const when = Math.max(at, this.now() + SWEEP_EVERY_MS);
    const current = await this.state.storage.getAlarm();
    if (current === null || current > when) await this.state.storage.setAlarm(when);
  }
}
