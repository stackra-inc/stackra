/**
 * Stackra file contract:
 * Purpose: `ANSWER_NO_SOURCE_SCHEMA`, the props of `answer.no_source`: the marker the server adds when an answer
 *          cites no source, with the reason code.
 * Boundary: a zod constant, the props of one catalogue block (`answer.no_source`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

/** The props of `answer.no_source`. */
export const ANSWER_NO_SOURCE_SCHEMA = z.strictObject({
  reason: z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/)
    .max(64),
});
