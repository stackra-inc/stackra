/**
 * Stackra file contract:
 * Purpose: `ANSWER_ARTIFACT_SCHEMA`, the props of `answer.artifact`: a saved file by id, name, kind (its extension),
 *          version and size, never a link.
 * Boundary: a zod constant, the props of one catalogue block (`answer.artifact`). The server validates them with
 *           `validateDocument` and resolves every value from a tool result before the block is sent; the model never
 *           types a final number, an id or markup.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); ADR 0110 (decision 4); the approved kit plan, section 8.2.
 */
import { z } from "zod";

/** The props of `answer.artifact`. */
export const ANSWER_ARTIFACT_SCHEMA = z.strictObject({
  artifactId: z.string().min(1).max(128),
  name: z.string().min(1).max(255),
  kind: z
    .string()
    .regex(/^[a-z0-9]+$/)
    .max(16),
  version: z.number().int().min(1),
  bytes: z.number().int().min(0),
});
