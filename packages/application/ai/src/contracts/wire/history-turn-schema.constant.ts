/**
 * Stackra file contract:
 * Purpose: `HISTORY_TURN_SCHEMA`, the zod schema of one turn of a thread's history: its id, who spoke (`user` or
 *          `assistant`), the text, and the answer's `data-blocks` part when it had one.
 * Boundary: a zod constant. A `history` message carries the turns a client rebuilds the conversation from after a
 *           reload, a thread switch or `replay_gone`, with the turn boundaries a replay of chunks cannot give.
 *           Guarded text only, as stored (ADR 0100 decision 9).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12 and 15, amendment of 2026-12-05).
 */
import { z } from "zod";

import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
import { BLOCKS_PART_SCHEMA } from "#contracts/wire/blocks-part-schema.constant";
import { WIRE_ID_SCHEMA } from "#contracts/wire/wire-id-schema.constant";

/** One turn of a thread's history. */
export const HISTORY_TURN_SCHEMA = z.strictObject({
  id: WIRE_ID_SCHEMA,
  role: z.enum(["user", "assistant"]),
  text: z.string().max(ASSISTANT_WIRE_LIMITS.textLength),
  blocks: BLOCKS_PART_SCHEMA.exactOptional(),
});
