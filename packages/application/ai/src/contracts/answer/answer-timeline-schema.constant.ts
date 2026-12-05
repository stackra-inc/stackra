/**
 * Stackra file contract:
 * Purpose: `ANSWER_TIMELINE_SCHEMA`, the props of `answer.timeline`: up to eight dated entries with a title, detail
 *          and status.
 * Boundary: a zod constant, the props of one catalogue block (`answer.timeline`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";
import { ANSWER_REF_SCHEMA } from "#contracts/answer/answer-ref-schema.constant";

/** The props of `answer.timeline`. */
export const ANSWER_TIMELINE_SCHEMA = z.strictObject({
  items: z
    .array(
      z.strictObject({
        at: ANSWER_REF_SCHEMA,
        title: ANSWER_LABEL_SCHEMA,
        detail: z.string().max(240).exactOptional(),
        status: ANSWER_LABEL_SCHEMA.exactOptional(),
      }),
    )
    .min(1)
    .max(8),
});
