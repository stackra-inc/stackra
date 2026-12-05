/**
 * Stackra file contract:
 * Purpose: `DecisionRequest`, one decision put to the person: `kind`, `token`, `expiresAt`, an optional `preview`
 *          and `undoable`.
 * Boundary: a type only, inferred from `DECISION_REQUEST_SCHEMA`, so the schema is the one source of the shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24).
 */
import type { z } from "zod";

import type { DECISION_REQUEST_SCHEMA } from "#contracts/wire/decision-request-schema.constant";

/** One decision put to the person. */
export type DecisionRequest = z.infer<typeof DECISION_REQUEST_SCHEMA>;
