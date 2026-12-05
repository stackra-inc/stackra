/**
 * Stackra file contract:
 * Purpose: `AskPart`, the data of one `data-ask` part: a question back to the person, its answer form and
 *          options.
 * Boundary: a type only, inferred from `ASK_PART_SCHEMA`, so the schema is the one source of the shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10 and 11).
 */
import type { z } from "zod";

import type { ASK_PART_SCHEMA } from "#contracts/wire/ask-part-schema.constant";

/** The data of a `data-ask` part. */
export type AskPart = z.infer<typeof ASK_PART_SCHEMA>;
