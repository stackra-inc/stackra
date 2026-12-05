/**
 * Stackra file contract:
 * Purpose: `ANSWER_SUGGESTIONS_SCHEMA`, the props of `answer.suggestions`: up to four follow-up prompts the person
 *          may send.
 * Boundary: a zod constant, the props of one catalogue block (`answer.suggestions`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";

/** The props of `answer.suggestions`. */
export const ANSWER_SUGGESTIONS_SCHEMA = z.strictObject({
  items: z
    .array(z.strictObject({ label: ANSWER_LABEL_SCHEMA, prompt: z.string().min(1).max(500) }))
    .min(1)
    .max(4),
});
