/**
 * Stackra file contract:
 * Purpose: `ANSWER_NODE_SCHEMA`, the zod schema of one `AnswerNode`: an optional id, a block key of the
 *          `registerBlocks` form (`<member>.<name>`, snake_case), JSON props and input, and child nodes, with no other
 *          key.
 * Boundary: a zod constant, recursive through `z.lazy`. A shape check only: whether the key is registered, fits the
 *           `answer` kind and gets props its schema accepts is `validateDocument`'s job on the server (ADR 0538
 *           decision 22), which the client never repeats. Strict, so a node with an unknown key (a script, a style)
 *           is refused here too.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 22); ADR 0110 (decisions 1 and 4).
 */
import { z } from "zod";

import type { AnswerNode } from "#contracts/wire/answer-node.type";

/** The block key pattern of `registerBlocks` (`@stackra/experience`): `<member>.<name>`, snake_case parts. */
const BLOCK_KEY = /^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+$/;

/** One node of an answer document. */
export const ANSWER_NODE_SCHEMA: z.ZodType<AnswerNode> = z.lazy(() =>
  z.strictObject({
    id: z.string().min(1).max(128).exactOptional(),
    block: z.string().max(200).regex(BLOCK_KEY),
    props: z.record(z.string(), z.json()).exactOptional(),
    input: z.json().exactOptional(),
    children: z.array(ANSWER_NODE_SCHEMA).exactOptional(),
  }),
);
