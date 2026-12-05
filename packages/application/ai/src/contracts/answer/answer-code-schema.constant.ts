/**
 * Stackra file contract:
 * Purpose: `ANSWER_CODE_SCHEMA`, the props of `answer.code`: a code sample with its language, shown as text, never
 *          run.
 * Boundary: a zod constant, the props of one catalogue block (`answer.code`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

/** The props of `answer.code`. */
export const ANSWER_CODE_SCHEMA = z.strictObject({
  language: z
    .string()
    .regex(/^[a-z0-9+#-]+$/)
    .max(32),
  code: z.string().min(1).max(20_000),
});
