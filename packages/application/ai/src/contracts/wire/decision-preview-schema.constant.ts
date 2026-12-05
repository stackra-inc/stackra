/**
 * Stackra file contract:
 * Purpose: `DECISION_PREVIEW_SCHEMA`, the zod schema of what a decision card shows before the press: a title, up to
 *          twelve lines (each cut to 200 characters for display, never refused for its length), an optional amount (a decimal string and its currency) and an optional field-by-field
 *          change list.
 * Boundary: a zod constant. The server builds the preview from the tool, its arguments and the records they touch,
 *           and binds the decision token to its hash (ADR 0538 decision 24); the model never writes it. An amount is
 *           a decimal string, never a float, so a price reads exactly as stored.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24); the approved kit plan, section 8.1.
 */
import { z } from "zod";

import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";

/** A preview line: accepted up to the wire bound, kept to its display length (cut, never refused). */
const LINE = z
  .string()
  .min(1)
  .max(ASSISTANT_WIRE_LIMITS.previewLineLength)
  .transform((line) => line.slice(0, ASSISTANT_WIRE_LIMITS.previewLineShown));

/** A decision's preview. */
export const DECISION_PREVIEW_SCHEMA = z.strictObject({
  title: z.string().min(1).max(120),
  lines: z.array(LINE).max(12),
  amount: z
    .strictObject({
      value: z.string().regex(/^-?\d{1,15}(?:\.\d{1,6})?$/),
      currency: z.string().regex(/^[A-Z]{3}$/),
    })
    .exactOptional(),
  diff: z
    .array(
      z.strictObject({
        path: z.string().min(1).max(200),
        before: z.string().max(500).exactOptional(),
        after: z.string().max(500).exactOptional(),
      }),
    )
    .max(20)
    .exactOptional(),
});
