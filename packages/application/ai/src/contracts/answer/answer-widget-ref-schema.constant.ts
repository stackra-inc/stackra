/**
 * Stackra file contract:
 * Purpose: `ANSWER_WIDGET_REF_SCHEMA`, the props of `answer.widget_ref`: a product dashboard tile by key, with its
 *          filters.
 * Boundary: a zod constant, the props of one catalogue block (`answer.widget_ref`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

/** The props of `answer.widget_ref`. */
export const ANSWER_WIDGET_REF_SCHEMA = z.strictObject({
  widgetKey: z
    .string()
    .regex(/^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)*$/)
    .max(200),
  filters: z.record(z.string().min(1).max(100), z.json()).exactOptional(),
});
