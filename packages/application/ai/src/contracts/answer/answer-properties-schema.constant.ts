/**
 * Stackra file contract:
 * Purpose: `ANSWER_PROPERTIES_SCHEMA`, the props of `answer.properties`: up to twelve labelled values of one record.
 * Boundary: a zod constant, the props of one catalogue block (`answer.properties`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";
import { ANSWER_REF_SCHEMA } from "#contracts/answer/answer-ref-schema.constant";

/** The props of `answer.properties`. */
export const ANSWER_PROPERTIES_SCHEMA = z.strictObject({
  items: z
    .array(z.strictObject({ label: ANSWER_LABEL_SCHEMA, value: ANSWER_REF_SCHEMA }))
    .min(1)
    .max(12),
});
