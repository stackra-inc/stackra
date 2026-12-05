/**
 * Stackra file contract:
 * Purpose: `WIRE_ID_SCHEMA`, the zod schema of an id on the assistant wire (a thread, run, client message, ask,
 *          decision token or attachment): a non-empty string of at most 128 characters, letters, digits, `_`, `-`,
 *          `.` and `:` only.
 * Boundary: a zod constant, internal to the wire schemas. Ids are opaque: the wire never reads a prefix or a date
 *           from one. The narrow alphabet keeps an id safe to log and to put in a URL without escaping.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 11).
 */
import { z } from "zod";

import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";

/** An opaque wire id. */
export const WIRE_ID_SCHEMA = z
  .string()
  .min(1)
  .max(ASSISTANT_WIRE_LIMITS.idLength)
  .regex(/^[\w.:-]+$/);
