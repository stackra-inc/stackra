/**
 * Stackra file contract:
 * Purpose: `ANSWER_FORM_SCHEMA`, the props of `answer.form`: an action's form, prefilled with values from tool
 *          results; submitting it creates a decision, never a write.
 * Boundary: a zod constant, the props of one catalogue block (`answer.form`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";
import { ANSWER_REF_SCHEMA } from "#contracts/answer/answer-ref-schema.constant";

/** The props of `answer.form`. */
export const ANSWER_FORM_SCHEMA = z.strictObject({
  id: z.string().min(1).max(128),
  actionKey: z
    .string()
    .regex(/^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+(?:@\d+)?$/)
    .max(200),
  values: z.record(z.string().min(1).max(100), ANSWER_REF_SCHEMA),
  submitLabel: ANSWER_LABEL_SCHEMA,
});
