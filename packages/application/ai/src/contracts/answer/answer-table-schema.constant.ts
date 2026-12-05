/**
 * Stackra file contract:
 * Purpose: `ANSWER_TABLE_SCHEMA`, the props of `answer.table`: typed columns, up to eight shown rows of values, and a
 *          handle that opens the full list.
 * Boundary: a zod constant, the props of one catalogue block (`answer.table`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_HANDLE_SCHEMA } from "#contracts/answer/answer-handle-schema.constant";
import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";
import { ANSWER_REF_SCHEMA } from "#contracts/answer/answer-ref-schema.constant";

/** The props of `answer.table`. */
export const ANSWER_TABLE_SCHEMA = z.strictObject({
  columns: z
    .array(
      z.strictObject({
        key: z
          .string()
          .regex(/^[a-z][a-z0-9_]*$/)
          .max(64),
        label: ANSWER_LABEL_SCHEMA,
        kind: z.enum(["text", "number", "money", "date", "status"]),
      }),
    )
    .min(1)
    .max(8),
  rows: z.array(z.array(ANSWER_REF_SCHEMA).max(8)).max(8),
  sourceKey: z.string().min(1).max(128).exactOptional(),
  more: ANSWER_HANDLE_SCHEMA.exactOptional(),
});
