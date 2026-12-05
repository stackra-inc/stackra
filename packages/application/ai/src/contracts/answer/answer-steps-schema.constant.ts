/**
 * Stackra file contract:
 * Purpose: `ANSWER_STEPS_SCHEMA`, the props of `answer.steps`: a plan or a guide as up to twelve titled steps, each
 *          to do, doing, done or failed.
 * Boundary: a zod constant, the props of one catalogue block (`answer.steps`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";

/** The props of `answer.steps`. */
export const ANSWER_STEPS_SCHEMA = z.strictObject({
  items: z
    .array(
      z.strictObject({
        title: ANSWER_LABEL_SCHEMA,
        state: z.enum(["todo", "doing", "done", "failed"]),
      }),
    )
    .min(1)
    .max(12),
});
