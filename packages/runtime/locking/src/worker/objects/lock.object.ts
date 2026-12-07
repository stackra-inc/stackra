/**
 * Stackra file contract:
 * Purpose: `LockObject`, the Durable Object class behind the `durable_object` lock driver: one shard of lock keys.
 *          For each held key it keeps the holder, the acquire attempt, the fencing token and the lapse instant, and
 *          for the whole shard one fencing counter that only grows. It answers `acquire`, `commit`, `abort`, `renew`
 *          and `release` requests over `fetch` (JSON in, JSON out; `LOCK_OBJECT_REQUEST_SCHEMA`), each in one storage
 *          transaction, and sweeps lapsed holds on its alarm.
 * Boundary: the generated Workers entry re-exports it and Runway binds it (`durable_objects.bindings`, a
 *           `new_sqlite_classes` migration) when config selects the driver (gen's `WORKER_DURABLE_OBJECT_CLASSES`).
 *           Expiry is read from the runtime's `Date.now()` (overridable by a subclass in tests), never from the
 *           caller, so a caller with a drifting clock cannot stretch a lease. The counter is shard-wide rather than
 *           per key: it still grows for every key, and a released key leaves no row behind, so storage stays bounded
 *           by the keys held now. It keeps no secret and no tenant data: keys are opaque strings and no value is
 *           stored with them. A malformed request is a 400 naming the bad fields, never their values; a method other
 *           than POST is a 405. Storage failures reject `fetch`, so the runtime answers 500 and the driver throws.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0149 (decisions 2 and 3); ADR 0103 (decision 1).
 */
import { LOCK_OBJECT_REQUEST_SCHEMA } from "#worker/constants/lock-object-request-schema.constant";
import type { DurableObjectStateLike } from "#worker/types/durable-object-state-like.type";
import type { LockHold } from "#worker/types/lock-hold.type";
import type { LockObjectReply } from "#worker/types/lock-object-reply.type";
import type { LockObjectRequest } from "#worker/types/lock-object-request.type";

/** The storage key of the shard's fencing counter: the last token this shard gave or committed. */
const COUNTER = "counter";

/** The storage prefix of every held key. */
const HOLD_PREFIX = "hold:";

/** The storage key of the hold on lock key `key`. */
const holdKey = (key: string): string => HOLD_PREFIX + key;

/** The hold on each of `keys` as `txn` reads it, in key order; `undefined` where a key is free. */
const holdsIn = (
  txn: DurableObjectStateLike["storage"],
  keys: readonly string[],
): Promise<(LockHold | undefined)[]> =>
  Promise.all(keys.map((key) => txn.get<LockHold>(holdKey(key))));

/** Each key once, in the order first given. */
const unique = (keys: readonly string[]): readonly string[] => [...new Set(keys)];

/** A JSON answer with `status`. */
const answer = (status: number, body: unknown): Response => Response.json(body, { status });

/**
 * One shard of locks.
 *
 * @example
 * // .stackra/entry/worker.ts
 * export { LockObject } from "@stackra/locking/worker";
 */
export class LockObject {
  /** The object's state. */
  protected readonly state: DurableObjectStateLike;

  /**
   * @param state - the runtime's object state.
   * @param _env - the Worker's bindings (unused: a lock shard reads nothing but its own storage).
   */
  constructor(state: DurableObjectStateLike, _env: unknown) {
    this.state = state;
  }

  /**
   * Answers one acquire, commit, abort, renew or release request.
   *
   * @returns 200 with a `LockObjectReply`; 400 for a body that is not a lock request; 405 for a method other than POST.
   */
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST")
      return answer(405, { error: "A LockObject answers POST requests only" });
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return answer(400, { error: "The body of a lock request is JSON" });
    }
    const parsed = LOCK_OBJECT_REQUEST_SCHEMA.safeParse(body);
    if (!parsed.success) {
      // Field paths only: a request never carries a secret, but an answer echoes no caller value anyway.
      const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "(body)");
      return answer(400, { error: `Not a lock request: ${[...new Set(fields)].join(", ")}` });
    }
    return answer(200, await this.handle(parsed.data));
  }

  /**
   * The alarm handler: drops every hold that has lapsed, then sets the alarm for the next lapse, if any hold remains.
   * A hold taken again between the listing and the delete is kept, because the delete re-reads it in a transaction.
   */
  async alarm(): Promise<void> {
    const { storage } = this.state;
    const holds = await storage.list?.<LockHold>({ prefix: HOLD_PREFIX });
    if (holds === undefined) return;
    const now = this.now();
    const lapsed: string[] = [];
    let next: number | undefined;
    for (const [name, hold] of holds) {
      if (hold.expiresAt <= now) lapsed.push(name);
      else next = Math.min(next ?? Number.POSITIVE_INFINITY, hold.expiresAt);
    }
    if (lapsed.length > 0)
      await storage.transaction(async (txn) => {
        const current = await Promise.all(lapsed.map((name) => txn.get<LockHold>(name)));
        const still = lapsed.filter((_name, index) => {
          const hold = current[index];
          return hold !== undefined && hold.expiresAt <= now;
        });
        await Promise.all(still.map((name) => txn.delete(name)));
      });
    if (next !== undefined) await storage.setAlarm?.(next);
  }

  /** The current instant in epoch milliseconds; a test subclass may move it. */
  protected now(): number {
    return Date.now();
  }

  /** Runs one well-formed request. */
  private handle(request: LockObjectRequest): Promise<LockObjectReply> {
    switch (request.op) {
      case "acquire": {
        return this.acquire(request);
      }
      case "commit": {
        return this.commit(request);
      }
      case "abort": {
        return this.abort(request);
      }
      case "renew": {
        return this.renew(request);
      }
      case "release": {
        return this.release(request);
      }
    }
  }

  /**
   * Takes every key or none. With `commit` the token is the counter plus one, stored at once; without it the token is
   * provisional (the counter is not moved) and the holds wait for `commit`.
   */
  private async acquire(
    request: Extract<LockObjectRequest, { op: "acquire" }>,
  ): Promise<LockObjectReply> {
    const { owner, nonce, ttlMs, commit } = request;
    const keys = unique(request.keys);
    const now = this.now();
    const expiresAt = now + ttlMs;
    const reply = await this.state.storage.transaction(async (txn): Promise<LockObjectReply> => {
      const holds = await holdsIn(txn, keys);
      if (holds.some((hold) => hold !== undefined && hold.expiresAt > now)) return { ok: false };
      const token = ((await txn.get<number>(COUNTER)) ?? 0) + 1;
      const hold: LockHold = commit
        ? { owner, nonce, token, expiresAt }
        : { owner, nonce, expiresAt };
      await Promise.all(keys.map((key) => txn.put(holdKey(key), hold)));
      if (commit) await txn.put(COUNTER, token);
      return { ok: true, token };
    });
    if (reply.ok) await this.wakeBy(expiresAt);
    return reply;
  }

  /**
   * Gives the keys a provisional `acquire` took their final token, and moves the counter up to it; `ok: false`, with
   * nothing changed, when any of them lapsed or was taken by another attempt since.
   */
  private commit(request: Extract<LockObjectRequest, { op: "commit" }>): Promise<LockObjectReply> {
    const { owner, nonce, token } = request;
    return this.replaceHolds(
      unique(request.keys),
      (hold) => hold.owner === owner && hold.nonce === nonce,
      (hold) => ({ ...hold, token }),
      async (txn) => {
        const counter = (await txn.get<number>(COUNTER)) ?? 0;
        if (token > counter) await txn.put(COUNTER, token);
      },
    );
  }

  /** Drops the keys the attempt `nonce` of `owner` took, committed or not; other holders' keys stay. */
  private async abort(
    request: Extract<LockObjectRequest, { op: "abort" }>,
  ): Promise<LockObjectReply> {
    const { owner, nonce } = request;
    await this.dropHolds(request.keys, (hold) => hold.owner === owner && hold.nonce === nonce);
    return { ok: true };
  }

  /**
   * Keeps every key `owner` holds with `token` for `ttlMs` from now; `ok: false`, with nothing changed, when any of
   * them lapsed, was released or is held by another lease.
   */
  private async renew(
    request: Extract<LockObjectRequest, { op: "renew" }>,
  ): Promise<LockObjectReply> {
    const { owner, token, ttlMs } = request;
    const expiresAt = this.now() + ttlMs;
    const reply = await this.replaceHolds(
      unique(request.keys),
      (hold) => hold.owner === owner && hold.token === token,
      (hold) => ({ ...hold, expiresAt }),
    );
    if (reply.ok) await this.wakeBy(expiresAt);
    return reply;
  }

  /**
   * In one storage transaction: when every key has a live hold that `ours` accepts, replaces each with `change(hold)`
   * and runs `alsoInTransaction` in the same transaction; otherwise changes nothing and answers `ok: false`. What
   * `commit` and `renew` share: both act only on holds the caller still has, all of them or none.
   */
  private replaceHolds(
    keys: readonly string[],
    ours: (hold: LockHold) => boolean,
    change: (hold: LockHold) => LockHold,
    alsoInTransaction?: (txn: DurableObjectStateLike["storage"]) => Promise<void>,
  ): Promise<LockObjectReply> {
    const now = this.now();
    return this.state.storage.transaction(async (txn): Promise<LockObjectReply> => {
      const holds = await holdsIn(txn, keys);
      if (!holds.every((hold) => hold !== undefined && hold.expiresAt > now && ours(hold)))
        return { ok: false };
      await Promise.all(
        keys.map((key, index) => txn.put(holdKey(key), change(holds[index] as LockHold))),
      );
      if (alsoInTransaction !== undefined) await alsoInTransaction(txn);
      return { ok: true };
    });
  }

  /** Frees each key `owner` still holds with `token`; a key a newer lease holds (a larger token) stays held. */
  private async release(
    request: Extract<LockObjectRequest, { op: "release" }>,
  ): Promise<LockObjectReply> {
    const { owner, token } = request;
    await this.dropHolds(request.keys, (hold) => hold.owner === owner && hold.token === token);
    return { ok: true };
  }

  /**
   * In one storage transaction, deletes the hold on each of `keys` that `ours` accepts; a key free or held by another
   * holder stays as it is. What `abort` (by nonce) and `release` (by token) share.
   */
  private dropHolds(keys: readonly string[], ours: (hold: LockHold) => boolean): Promise<void> {
    const each = unique(keys);
    return this.state.storage.transaction(async (txn) => {
      const holds = await holdsIn(txn, each);
      const dropped = each.filter((_key, index) => {
        const hold = holds[index];
        return hold !== undefined && ours(hold);
      });
      await Promise.all(dropped.map((key) => txn.delete(holdKey(key))));
    });
  }

  /** Makes sure the alarm fires no later than `at`, so a hold whose holder vanished is swept after it lapses. */
  private async wakeBy(at: number): Promise<void> {
    const { storage } = this.state;
    if (storage.getAlarm === undefined || storage.setAlarm === undefined) return;
    const current = await storage.getAlarm();
    if (current === null || current > at) await storage.setAlarm(at);
  }
}
