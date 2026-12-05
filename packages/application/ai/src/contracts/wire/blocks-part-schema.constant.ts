/**
 * Stackra file contract:
 * Purpose: `BLOCKS_PART_SCHEMA`, the zod schema of the data of one `data-blocks` part: `{ v: 1, catalogue: "1.0",
 *          blocks }`, where `blocks` is one answer document (1 to 32 top-level nodes).
 * Boundary: a zod constant. One `data-blocks` part per answer (ADR 0538 decision 22). The document nests at most 8
 *           deep, and a node naming a catalogue v1 block must carry props its catalogue schema accepts (a product's own
 *           `answer.<name>` block is checked by the server's `AnswerValidator`). `catalogue` carries ADR 0110
 *           decision 1's major for the whole document, because block keys carry no version; a client that does not
 *           know the catalogue's major refuses the part rather than drawing it wrong. The server has validated and
 *           resolved the document before it is sent.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 22); ADR 0110 (decisions 1 and 4).
 */
import { z } from "zod";

import { ANSWER_NODE_SCHEMA } from "#contracts/wire/answer-node-schema.constant";
import { ANSWER_CATALOGUE } from "#contracts/answer/answer-catalogue.constant";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
import type { AnswerNode } from "#contracts/wire/answer-node.type";

/** The catalogue schemas by key, as a plain lookup. */
const CATALOGUE: Readonly<Record<string, z.ZodType>> = ANSWER_CATALOGUE;

/**
 * Each node with its path and depth, the top level being depth 1.
 *
 * @yields one `[node, path, depth]` per node, parents before children, stopping one level below the depth limit.
 */
function* walk(
  nodes: readonly AnswerNode[],
  path: string,
  depth: number,
): Generator<readonly [AnswerNode, string, number]> {
  for (const [index, node] of nodes.entries()) {
    const at = path === "" ? String(index) : `${path}.children.${index}`;
    yield [node, at, depth];
    if (depth <= ASSISTANT_WIRE_LIMITS.nodeDepth) yield* walk(node.children ?? [], at, depth + 1);
  }
}

/** The data of a `data-blocks` part. */
export const BLOCKS_PART_SCHEMA = z
  .strictObject({
    v: z.literal(1),
    catalogue: z.literal("1.0"),
    blocks: z.array(ANSWER_NODE_SCHEMA).min(1).max(ASSISTANT_WIRE_LIMITS.blocksPerPart),
  })
  .superRefine((part, context) => {
    for (const [node, path, depth] of walk(part.blocks, "", 1)) {
      if (depth > ASSISTANT_WIRE_LIMITS.nodeDepth) {
        context.addIssue({ code: "custom", path: ["blocks", path], message: "too deep" });
        return;
      }
      const schema = CATALOGUE[node.block];
      if (schema !== undefined && !schema.safeParse(node.props ?? {}).success)
        context.addIssue({ code: "custom", path: ["blocks", path], message: "invalid props" });
    }
  });
