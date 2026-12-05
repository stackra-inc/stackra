/**
 * Stackra file contract:
 * Purpose: `BLOCKS_PART_SCHEMA`, the zod schema of the data of one `data-blocks` part: `{ v: 1, catalogue: "1.0",
 *          blocks }`, where `blocks` is one answer document (1 to 32 top-level nodes).
 * Boundary: a zod constant. One `data-blocks` part per answer (ADR 0538 decision 22). `catalogue` carries ADR 0110
 *           decision 1's major for the whole document, because block keys carry no version; a client that does not
 *           know the catalogue's major refuses the part rather than drawing it wrong. The server has validated and
 *           resolved the document before it is sent.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 22); ADR 0110 (decisions 1 and 4).
 */
import { z } from "zod";

import { ANSWER_NODE_SCHEMA } from "#contracts/wire/answer-node-schema.constant";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";

/** The data of a `data-blocks` part. */
export const BLOCKS_PART_SCHEMA = z.strictObject({
  v: z.literal(1),
  catalogue: z.literal("1.0"),
  blocks: z.array(ANSWER_NODE_SCHEMA).min(1).max(ASSISTANT_WIRE_LIMITS.blocksPerPart),
});
