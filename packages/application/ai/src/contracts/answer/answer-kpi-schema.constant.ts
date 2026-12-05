/**
 * Stackra file contract:
 * Purpose: `ANSWER_KPI_SCHEMA`, the props of `answer.kpi`: one key figure with its label, value, unit, change and
 *          date.
 * Boundary: a zod constant, the props of one catalogue block (`answer.kpi`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";
import { ANSWER_REF_SCHEMA } from "#contracts/answer/answer-ref-schema.constant";

/** The props of `answer.kpi`. */
export const ANSWER_KPI_SCHEMA = z.strictObject({
  label: ANSWER_LABEL_SCHEMA,
  value: ANSWER_REF_SCHEMA,
  unit: z.string().min(1).max(16).exactOptional(),
  change: z
    .strictObject({ value: ANSWER_REF_SCHEMA, direction: z.enum(["up", "down", "flat"]) })
    .exactOptional(),
  asOf: z.string().max(40).exactOptional(),
});
