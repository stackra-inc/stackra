/**
 * Stackra file contract:
 * Purpose: `ASK_REPLY_SCHEMA`, the zod schema of an `AskReply`: the ask's id and exactly one of the picked `values`,
 *          the typed `text` or `skip: true`.
 * Boundary: a zod constant; the body of the `reply` client message. A reply carries one answer form only, so the
 *           server never has to guess which one the person meant; the server then checks the values against the
 *           ask's own options (phase 2), since the schema does not know them.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 18).
 */
import { z } from "zod";

import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
import { WIRE_ID_SCHEMA } from "#contracts/wire/wire-id-schema.constant";

/** The reply to one ask. */
export const ASK_REPLY_SCHEMA = z
  .strictObject({
    askId: WIRE_ID_SCHEMA,
    values: z
      .array(z.string().min(1).max(200))
      .min(1)
      .max(ASSISTANT_WIRE_LIMITS.askOptions.max)
      .exactOptional(),
    text: z.string().min(1).max(ASSISTANT_WIRE_LIMITS.replyTextLength).exactOptional(),
    skip: z.literal(true).exactOptional(),
  })
  .refine(
    (reply) =>
      [reply.values, reply.text, reply.skip].filter((form) => form !== undefined).length === 1,
    { message: "a reply carries exactly one of values, text or skip" },
  );
