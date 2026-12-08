/**
 * Stackra file contract:
 * Purpose: `REQUIREMENT_ID_SCHEMA`, the zod shape of a requirement id (and of a checker key): snake_case, starting
 *          with a letter, at most 64 characters.
 * Boundary: data only; the catalogue schemas, the action inputs and the path parameter all take it, so an id that
 *           reaches the database is always well-formed.
 * Runtime: isomorphic
 * Governing contract: the naming rule (machine codes are snake_case).
 */
import { z } from "zod";

/** Accepts a snake_case requirement id such as `duns_number` or `apple_org_enrolment`. */
export const REQUIREMENT_ID_SCHEMA = z
  .string()
  .max(64)
  .regex(/^[a-z][a-z0-9_]*$/);
