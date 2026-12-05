/**
 * Stackra file contract:
 * Purpose: `ANSWER_REF_SCHEMA`, the zod schema of a value in an answer block: a number, a short text, or a reference
 *          `{ ref: { call, path } }` to a field of a tool call's result.
 * Boundary: a zod constant shared by the catalogue schemas. The server replaces every reference with the value it
 *           names before the block is sent (values come from tools only, the approved kit plan, section 4.3, rule 4);
 *           a reference the server cannot resolve fails the answer.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

/** A value, or where to read it from a tool result. */
export const ANSWER_REF_SCHEMA = z.union([
  z.number(),
  z.string().max(500),
  z.strictObject({
    ref: z.strictObject({ call: z.string().min(1).max(128), path: z.string().min(1).max(200) }),
  }),
]);
