/**
 * Stackra file contract:
 * Purpose: `ANSWER_DRAFT_SCHEMA`, the props of `answer.draft`: a message, email, post or note the person edits before
 *          sending; sending is a separate decision.
 * Boundary: a zod constant, the props of one catalogue block (`answer.draft`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

import { ANSWER_HANDLE_SCHEMA } from "#contracts/answer/answer-handle-schema.constant";

/** The props of `answer.draft`. */
export const ANSWER_DRAFT_SCHEMA = z.strictObject({
  channel: z.enum(["message", "email", "post", "note"]),
  to: z.array(ANSWER_HANDLE_SCHEMA).max(20).exactOptional(),
  subject: z.string().max(200).exactOptional(),
  body: z.string().min(1).max(10_000),
});
