/**
 * Stackra file contract:
 * Purpose: `answerBlocks(allowed?)`, the allow-list map that the server passes to `validateDocument` with kind
 *          `answer`: every catalogue v1 block and every product block registered through `registerAnswerProductBlocks`,
 *          by key, or only the keys `allowed` names.
 * Boundary: pure over `ANSWER_BLOCK_CLASSES`; a new map on each call, so a caller may add its product blocks to it.
 *           An allowed key that neither the catalogue nor the product registry holds throws: the allow-list is
 *           configuration
 *           (`blocks.allowed`), and missing or wrong configuration fails closed, never silently wider or narrower.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); the approved kit plan, section 5 (`BlocksConfig.allowed`).
 */
import type { BlockClass } from "@stackra/experience";

import { ANSWER_BLOCK_CLASSES } from "#answer/constants/answer-block-classes.constant";
import { ANSWER_PRODUCT_BLOCKS } from "#answer/constants/answer-product-blocks.constant";

/**
 * The catalogue's block classes, by key, narrowed to `allowed` when given.
 *
 * @throws RangeError when `allowed` names a key that is neither in catalogue v1 nor registered by the product.
 * @example
 * const problems = validateDocument(part.blocks, { kind: ExperienceKind.Answer, blocks: answerBlocks(config.allowed) });
 */
export function answerBlocks(allowed?: readonly string[]): ReadonlyMap<string, BlockClass> {
  const all = new Map([...ANSWER_BLOCK_CLASSES, ...ANSWER_PRODUCT_BLOCKS]);
  if (allowed === undefined) return all;
  const unknown = allowed.filter((key) => !all.has(key));
  if (unknown.length > 0)
    throw new RangeError(`answerBlocks: not an answer block: ${unknown.join(", ")}`);
  return new Map([...all].filter(([key]) => allowed.includes(key)));
}
