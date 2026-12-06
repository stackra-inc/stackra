/**
 * Stackra file contract:
 * Purpose: `LockObjectRequest`, one request a `LockObject` answers (`acquire`, `commit`, `abort`, `renew`, `release`),
 *          as `LOCK_OBJECT_REQUEST_SCHEMA` reads it.
 * Boundary: a type only, derived from the schema so the two never drift. Internal to the `./worker` entry.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */
import type { z } from "zod";

import type { LOCK_OBJECT_REQUEST_SCHEMA } from "#worker/constants/lock-object-request-schema.constant";

/** One request to a `LockObject`. */
export type LockObjectRequest = z.infer<typeof LOCK_OBJECT_REQUEST_SCHEMA>;
