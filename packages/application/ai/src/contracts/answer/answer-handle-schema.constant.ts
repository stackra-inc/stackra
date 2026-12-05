/**
 * Stackra file contract:
 * Purpose: `ANSWER_HANDLE_SCHEMA`, the zod schema of a record handle in an answer block: `r1`, `r2` and so on, never
 *          a record's real id.
 * Boundary: a zod constant shared by the catalogue schemas. The server maps each handle to the record it read for the
 *           person, so the model never sees or types a real id (the approved kit plan, section 4.3, rule 4).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

/** A record handle. */
export const ANSWER_HANDLE_SCHEMA = z.string().regex(/^r[1-9]\d{0,3}$/);
