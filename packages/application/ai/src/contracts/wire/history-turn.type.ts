/**
 * Stackra file contract:
 * Purpose: `HistoryTurn`, one turn of a thread's history: `id`, `role`, `text` and an optional `blocks` part.
 * Boundary: a type only, inferred from `HISTORY_TURN_SCHEMA`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 15, amendment of 2026-12-05).
 */
import type { z } from "zod";

import type { HISTORY_TURN_SCHEMA } from "#contracts/wire/history-turn-schema.constant";

/** One turn of a thread's history. */
export type HistoryTurn = z.infer<typeof HISTORY_TURN_SCHEMA>;
