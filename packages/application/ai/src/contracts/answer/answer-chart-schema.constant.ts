/**
 * Stackra file contract:
 * Purpose: `ANSWER_CHART_SCHEMA`, the props of `answer.chart`: a bar, line, area, pie, donut or scatter chart, its x
 *          label and up to eight series of up to 24 points.
 * Boundary: a zod constant, the props of one catalogue block (`answer.chart`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";
import { ANSWER_REF_SCHEMA } from "#contracts/answer/answer-ref-schema.constant";

/** The props of `answer.chart`. */
export const ANSWER_CHART_SCHEMA = z.strictObject({
  kind: z.enum(["bar", "line", "area", "pie", "donut", "scatter"]),
  x: ANSWER_LABEL_SCHEMA,
  categories: z.array(ANSWER_LABEL_SCHEMA).max(24).exactOptional(),
  series: z
    .array(
      z.strictObject({
        label: ANSWER_LABEL_SCHEMA,
        points: z.array(ANSWER_REF_SCHEMA).min(1).max(24),
      }),
    )
    .min(1)
    .max(8),
  unit: z.string().min(1).max(16).exactOptional(),
});
