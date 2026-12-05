/**
 * Stackra file contract:
 * Purpose: `ANSWER_LABEL_SCHEMA`, the zod schema of a label in an answer block: a short text of 1 to 80 characters.
 * Boundary: a zod constant shared by the catalogue schemas; words the person reads, never markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

/** A short label. */
export const ANSWER_LABEL_SCHEMA = z.string().min(1).max(80);
