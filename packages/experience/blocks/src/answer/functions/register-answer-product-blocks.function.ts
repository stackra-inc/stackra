/**
 * Stackra file contract:
 * Purpose: `registerAnswerProductBlocks(entries)`, the explicit way a product adds its own answer blocks to the
 *          server's validator: each `answer.<name>` key with a `Block` class of kind `answer`, so a part that names one
 *          passes `ExperienceAnswerValidatorDriver` and the configuration's `blocks.allowed` may list it.
 * Boundary: writes `ANSWER_PRODUCT_BLOCKS`. It refuses (throws) rather than widening: a key outside `answer.<name>`
 *           snake case, a catalogue v1 key, a key already another class's, or a class that is not a block of kind
 *           `answer`. Nothing else adds to the map, so no part passes unchecked.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21, 22 and 28, amendment of 2026-12-05).
 */
import { ExperienceKind } from "@stackra/experience/contracts";
import type { BlockClass } from "@stackra/experience";
import { blockKinds } from "@stackra/experience";

import { ANSWER_BLOCK_CLASSES } from "#answer/constants/answer-block-classes.constant";
import { ANSWER_PRODUCT_BLOCKS } from "#answer/constants/answer-product-blocks.constant";

/** An answer block key: `answer.<name>`, snake case. */
const KEY = /^answer\.[a-z][a-z0-9_]*$/;

/**
 * Registers a product's answer blocks.
 *
 * @throws RangeError for a key that is not `answer.<name>`, is in catalogue v1, or is already another class's.
 * @throws TypeError for a class that is not a block of kind `answer`.
 * @example
 * registerAnswerProductBlocks([["answer.invoice", InvoiceAnswerBlock]]);
 */
export function registerAnswerProductBlocks(
  entries: Iterable<readonly [string, BlockClass]>,
): void {
  const catalogue = new Set(ANSWER_BLOCK_CLASSES.map(([key]) => key));
  const next = new Map(ANSWER_PRODUCT_BLOCKS);
  for (const [key, block] of entries) {
    if (!KEY.test(key))
      throw new RangeError(`An answer block key is answer.<name>, got ${JSON.stringify(key)}`);
    if (catalogue.has(key)) throw new RangeError(`${key} is a catalogue v1 block`);
    const taken = next.get(key);
    if (taken !== undefined && taken !== block)
      throw new RangeError(`${key} is already ${taken.name}'s`);
    if (!blockKinds(block).includes(ExperienceKind.Answer))
      throw new TypeError(`${block.name} (${key}) is not a block of kind answer`);
    next.set(key, block);
  }
  for (const [key, block] of next) ANSWER_PRODUCT_BLOCKS.set(key, block);
}
