/**
 * Stackra file contract:
 * Purpose: `LOCK_OBJECT_REQUEST_SCHEMA`, the zod schema of one request a `LockObject` answers over `fetch`:
 *          - `acquire`: take every key for `owner` under a fresh `nonce` for `ttlMs`, or none; with `commit` the token
 *            is assigned at once (a lease inside one shard), without it the token is provisional until `commit`.
 *          - `commit`: give the keys a provisional `acquire` took their final `token` (a lease across shards).
 *          - `abort`: drop the keys a provisional or committed `acquire` with `nonce` took (the rollback).
 *          - `renew`: keep the keys `owner` holds with `token` for `ttlMs` more, all or none.
 *          - `release`: free the keys `owner` holds with `token`.
 * Boundary: internal to the `./worker` entry, shared by the driver (which builds requests) and the object (which
 *           refuses anything else with a 400). Keys are opaque strings, never parsed; at most 256 per request and
 *           1 KiB each, so one request stays far inside a Durable Object's storage limits. `ttlMs` is at most a day:
 *           a lock that outlives a day without renewal guards nothing useful. Tokens are positive safe integers.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0149 (decisions 2 and 3).
 */
import { z } from "zod";

/** One lock key: opaque, non-empty, at most 1 KiB of UTF-16. */
const KEY = z.string().min(1).max(1024);

/** The keys of one request: at least one, at most 256. */
const KEYS = z.array(KEY).min(1).max(256);

/** Who holds a lease: the id of the `Locks` that took it. */
const OWNER = z.string().min(1).max(256);

/** One acquire attempt's id, so its rollback never touches another attempt's keys. */
const NONCE = z.string().min(1).max(128);

/** A lease lifetime in milliseconds: at least one, at most a day. */
const TTL_MS = z
  .number()
  .int()
  .min(1)
  .max(24 * 60 * 60 * 1000);

/** A fencing token: a positive safe integer. */
const TOKEN = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);

/** The requests a `LockObject` answers. */
export const LOCK_OBJECT_REQUEST_SCHEMA = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("acquire"),
    keys: KEYS,
    owner: OWNER,
    nonce: NONCE,
    ttlMs: TTL_MS,
    commit: z.boolean(),
  }),
  z.object({ op: z.literal("commit"), keys: KEYS, owner: OWNER, nonce: NONCE, token: TOKEN }),
  z.object({ op: z.literal("abort"), keys: KEYS, owner: OWNER, nonce: NONCE }),
  z.object({ op: z.literal("renew"), keys: KEYS, owner: OWNER, token: TOKEN, ttlMs: TTL_MS }),
  z.object({ op: z.literal("release"), keys: KEYS, owner: OWNER, token: TOKEN }),
]);
