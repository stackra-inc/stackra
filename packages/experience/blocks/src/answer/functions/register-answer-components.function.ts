/**
 * Stackra file contract:
 * Purpose: `registerAnswerComponents(components)`, joins each catalogue v1 `Block` class to the component the current
 *          runtime draws it with, in the process-wide block registry, so a `DocumentRenderer` can draw an answer.
 * Boundary: React-free: the components are passed in, so the web and native `registerAnswerBlocks` both call it with
 *           their own map; a process registers one runtime's components. A product block on the same key throws.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21, 22 and 32, amendment of 2026-12-05); STA-3327.
 */
import type { ANSWER_CATALOGUE } from "@stackra/ai/contracts";
import { registerBlocks } from "@stackra/experience";

import { ANSWER_BLOCK_CLASSES } from "#answer/constants/answer-block-classes.constant";

/**
 * Registers each answer block with its component.
 *
 * @param components - the runtime's component of each catalogue key.
 * @example
 * registerAnswerComponents(ANSWER_BLOCK_COMPONENTS);
 */
export function registerAnswerComponents(
  components: Readonly<Record<keyof typeof ANSWER_CATALOGUE, unknown>>,
): void {
  registerBlocks(
    ANSWER_BLOCK_CLASSES.map(([key, block]) => ({
      key,
      block,
      component: components[key as keyof typeof components] as never,
    })),
  );
}
