/**
 * Stackra file contract:
 * Purpose: `SCOPE_PART_SCHEMA`, the zod schema of the data of one `data-scope` part, the scope line under an answer:
 *          `checked` (what it read), `notChecked` (what it did not read) and `changed` (what it wrote), each at most 6
 *          lines of 140 characters.
 * Boundary: a zod constant. Short words the server writes from tool calls, never record bodies; stop shows what
 *           already ran through `changed` (the approved kit plan, section 7.2, C3).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 10); the approved kit plan, section 8.1.
 */
import { z } from "zod";

import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";

/** One list of the scope line. */
const LINES = z
  .array(z.string().min(1).max(ASSISTANT_WIRE_LIMITS.scopeLineLength))
  .max(ASSISTANT_WIRE_LIMITS.scopeLines);

/** The data of a `data-scope` part. */
export const SCOPE_PART_SCHEMA = z.strictObject({
  checked: LINES,
  notChecked: LINES,
  changed: LINES,
});
