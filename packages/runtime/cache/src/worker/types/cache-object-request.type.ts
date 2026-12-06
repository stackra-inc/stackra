/**
 * Stackra file contract:
 * Purpose: `CacheObjectRequest`, one request a `CacheObject` answers (`get`, `put`, `add`, `forget`, `keys`, `tag`,
 *          `tagged`, `forgetTag`), as `CACHE_OBJECT_REQUEST_SCHEMA` reads it.
 * Boundary: a type only, derived from the schema so the two never drift. Internal to the `./worker` entry.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */
import type { z } from "zod";

import type { CACHE_OBJECT_REQUEST_SCHEMA } from "#worker/constants/cache-object-request-schema.constant";

/** One request to a `CacheObject`. */
export type CacheObjectRequest = z.infer<typeof CACHE_OBJECT_REQUEST_SCHEMA>;
