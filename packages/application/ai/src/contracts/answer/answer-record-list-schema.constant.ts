/**
 * Stackra file contract:
 * Purpose: `ANSWER_RECORD_LIST_SCHEMA`, the props of `answer.record_list`: up to eight records by handle, each with a
 *          title, subtitle and status.
 * Boundary: a zod constant, the props of one catalogue block (`answer.record_list`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_HANDLE_SCHEMA } from "#contracts/answer/answer-handle-schema.constant";
import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";
import { ANSWER_REF_SCHEMA } from "#contracts/answer/answer-ref-schema.constant";

/** The props of `answer.record_list`. */
export const ANSWER_RECORD_LIST_SCHEMA = z.strictObject({
  items: z
    .array(
      z.strictObject({
        handle: ANSWER_HANDLE_SCHEMA,
        title: ANSWER_REF_SCHEMA,
        subtitle: ANSWER_REF_SCHEMA.exactOptional(),
        status: ANSWER_LABEL_SCHEMA.exactOptional(),
      }),
    )
    .min(1)
    .max(8),
});
