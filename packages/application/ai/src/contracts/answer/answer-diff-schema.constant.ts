/**
 * Stackra file contract:
 * Purpose: `ANSWER_DIFF_SCHEMA`, the props of `answer.diff`: up to twenty files, each with its path and the text
 *          before and after.
 * Boundary: a zod constant, the props of one catalogue block (`answer.diff`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

/** The props of `answer.diff`. */
export const ANSWER_DIFF_SCHEMA = z.strictObject({
  files: z
    .array(
      z.strictObject({
        path: z.string().min(1).max(500),
        before: z.string().max(50_000),
        after: z.string().max(50_000),
      }),
    )
    .min(1)
    .max(20),
});
