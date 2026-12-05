/**
 * Stackra file contract:
 * Purpose: `ANSWER_ALERT_SCHEMA`, the props of `answer.alert`: a notice with its tone (info, success, warning or
 *          danger, also shown in words), a title and a body.
 * Boundary: a zod constant, the props of one catalogue block (`answer.alert`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";

/** The props of `answer.alert`. */
export const ANSWER_ALERT_SCHEMA = z.strictObject({
  tone: z.enum(["info", "success", "warning", "danger"]),
  title: ANSWER_LABEL_SCHEMA,
  body: z.string().max(500).exactOptional(),
});
