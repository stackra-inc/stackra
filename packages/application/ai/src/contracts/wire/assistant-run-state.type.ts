/**
 * Stackra file contract:
 * Purpose: `AssistantRunState`, the run state a `state` server message carries: `runId`, its `RunStatus` and the decisions it waits on.
 * Boundary: a type only, inferred from `ASSISTANT_RUN_STATE_SCHEMA`, so the schema is the one source of the shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 15).
 */
import type { z } from "zod";

import type { ASSISTANT_RUN_STATE_SCHEMA } from "#contracts/wire/assistant-run-state-schema.constant";

/** A run's state on the wire. */
export type AssistantRunState = z.infer<typeof ASSISTANT_RUN_STATE_SCHEMA>;
