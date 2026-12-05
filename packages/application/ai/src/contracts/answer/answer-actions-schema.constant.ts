/**
 * Stackra file contract:
 * Purpose: `ANSWER_ACTIONS_SCHEMA`, the props of `answer.actions`: up to four buttons that open a record, navigate,
 *          run a page action or send a prompt; anything that writes becomes a decision.
 * Boundary: a zod constant, the props of one catalogue block (`answer.actions`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";

/** The props of `answer.actions`. */
export const ANSWER_ACTIONS_SCHEMA = z.strictObject({
  items: z
    .array(
      z.strictObject({
        label: ANSWER_LABEL_SCHEMA,
        action: z.enum(["open_record", "navigate", "page_action", "prompt"]),
        target: z.string().min(1).max(500),
      }),
    )
    .min(1)
    .max(4),
});
