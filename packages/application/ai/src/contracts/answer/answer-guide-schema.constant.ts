/**
 * Stackra file contract:
 * Purpose: `ANSWER_GUIDE_SCHEMA`, the props of `answer.guide`: a pointer at a place in the product (an anchor the
 *          page declares), with a title and steps.
 * Boundary: a zod constant, the props of one catalogue block (`answer.guide`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";

/** The props of `answer.guide`. */
export const ANSWER_GUIDE_SCHEMA = z.strictObject({
  anchor: z
    .string()
    .regex(/^[a-z][a-z0-9_.-]*$/)
    .max(200),
  title: ANSWER_LABEL_SCHEMA,
  steps: z.array(z.string().min(1).max(240)).max(8).exactOptional(),
});
