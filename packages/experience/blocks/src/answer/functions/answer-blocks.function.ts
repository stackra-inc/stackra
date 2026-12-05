/**
 * Stackra file contract:
 * Purpose: `answerBlocks(allowed?)`, the allow-list map of catalogue v1 that the server passes to `validateDocument`
 *          with kind `answer`: every core answer block by key, or only the keys `allowed` names.
 * Boundary: pure over `ANSWER_BLOCK_CLASSES`; a new map on each call, so a caller may add its product blocks to it.
 *           An allowed key the catalogue does not hold throws: the allow-list is configuration
 *           (`blocks.allowed`), and missing or wrong configuration fails closed, never silently wider or narrower.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); the approved kit plan, section 5 (`BlocksConfig.allowed`).
 */
import type { BlockClass } from "@stackra/experience";

import { ANSWER_BLOCK_CLASSES } from "#answer/constants/answer-block-classes.constant";

/**
 * The catalogue's block classes, by key, narrowed to `allowed` when given.
 *
 * @throws RangeError when `allowed` names a key that is not in catalogue v1.
 * @example
 * const problems = validateDocument(part.blocks, { kind: ExperienceKind.Answer, blocks: answerBlocks(config.allowed) });
 */
export function answerBlocks(allowed?: readonly string[]): ReadonlyMap<string, BlockClass> {
  const all = new Map(ANSWER_BLOCK_CLASSES);
  if (allowed === undefined) return all;
  const unknown = allowed.filter((key) => !all.has(key));
  if (unknown.length > 0)
    throw new RangeError(`answerBlocks: not in catalogue v1: ${unknown.join(", ")}`);
  return new Map([...all].filter(([key]) => allowed.includes(key)));
}
