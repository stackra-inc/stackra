/**
 * Stackra file contract:
 * Purpose: `CACHE_OBJECT_REQUEST_SCHEMA`, the zod schema of one request a `CacheObject` answers over `fetch`:
 *          - `get`: the text stored under `key`, while it lives.
 *          - `put`: store `text` under `key` for `ttlMs`.
 *          - `add`: store `text` under `key` for `ttlMs` only when nothing lives there (the atomic set-if-absent).
 *          - `forget`: drop each of `keys`.
 *          - `keys`: every live key that starts with `prefix`.
 *          - `tag`: add `member` to the set `set`, kept at least `ttlMs`.
 *          - `tagged`: every live member of `set`.
 *          - `forgetTag`: drop the set `set` (its members' entries live under their own routes and are dropped by
 *            the driver).
 * Boundary: internal to the `./worker` entry, shared by the driver (which builds requests) and the object (which
 *           refuses anything else with a 400). Keys and members are opaque, at most 1024 characters, and a set name at
 *           most 256, so a stored key (`e:<key>`, `s:<encoded set>/<member>`) stays inside a Durable Object's 2 KiB key
 *           limit; a request forgets at most 128 keys, the runtime's batch delete. Lifetimes are whole milliseconds.
 *           The text is the driver's JSON envelope, never parsed here.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150 (decisions 1, 2 and 4).
 */
import { z } from "zod";

/** A stored key or a set member: opaque, non-empty, at most 1024 characters. */
const KEY = z.string().min(1).max(1024);

/** A set name: opaque, non-empty, at most 256 characters. */
const SET = z.string().min(1).max(256);

/** A lifetime in whole milliseconds, at least one. */
const TTL_MS = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);

/** The requests a `CacheObject` answers. */
export const CACHE_OBJECT_REQUEST_SCHEMA = z.discriminatedUnion("op", [
  z.object({ op: z.literal("get"), key: KEY }),
  z.object({ op: z.literal("put"), key: KEY, text: z.string(), ttlMs: TTL_MS }),
  z.object({ op: z.literal("add"), key: KEY, text: z.string(), ttlMs: TTL_MS }),
  z.object({ op: z.literal("forget"), keys: z.array(KEY).min(1).max(128) }),
  z.object({ op: z.literal("keys"), prefix: z.string().max(1024) }),
  z.object({ op: z.literal("tag"), set: SET, member: KEY, ttlMs: TTL_MS }),
  z.object({ op: z.literal("tagged"), set: SET }),
  z.object({ op: z.literal("forgetTag"), set: SET }),
]);
