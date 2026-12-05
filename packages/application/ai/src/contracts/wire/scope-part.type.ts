/**
 * Stackra file contract:
 * Purpose: `ScopePart`, the data of one `data-scope` part: what the answer checked, did not check and changed.
 * Boundary: a type only, inferred from `SCOPE_PART_SCHEMA`, so the schema is the one source of the shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 10).
 */
import type { z } from "zod";

import type { SCOPE_PART_SCHEMA } from "#contracts/wire/scope-part-schema.constant";

/** The data of a `data-scope` part. */
export type ScopePart = z.infer<typeof SCOPE_PART_SCHEMA>;
