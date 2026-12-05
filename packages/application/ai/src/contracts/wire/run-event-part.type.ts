/**
 * Stackra file contract:
 * Purpose: `RunEventPart`, the data of one `data-run-event` part: one event of a long-running build or plan run.
 * Boundary: a type only, inferred from `RUN_EVENT_PART_SCHEMA`, so the schema is the one source of the shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 10).
 */
import type { z } from "zod";

import type { RUN_EVENT_PART_SCHEMA } from "#contracts/wire/run-event-part-schema.constant";

/** The data of a `data-run-event` part. */
export type RunEventPart = z.infer<typeof RUN_EVENT_PART_SCHEMA>;
