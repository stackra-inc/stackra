/**
 * Stackra file contract:
 * Purpose: `ANSWER_KPI_GROUP_SCHEMA`, the props of `answer.kpi_group`: one to six key figures shown together.
 * Boundary: a zod constant, the props of one catalogue block (`answer.kpi_group`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_KPI_SCHEMA } from "#contracts/answer/answer-kpi-schema.constant";

/** The props of `answer.kpi_group`. */
export const ANSWER_KPI_GROUP_SCHEMA = z.strictObject({
  items: z.array(ANSWER_KPI_SCHEMA).min(1).max(6),
});
