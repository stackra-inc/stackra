/**
 * Stackra file contract:
 * Purpose: `registerAnswerBlocks()` (native), joins each catalogue v1 `Block` class to its native component in the
 *          process-wide block registry, once, so the native `DocumentRenderer` can draw an answer document.
 * Boundary: idempotent; a phone process registers the native components and a web process the web ones (the registry
 *           holds one component per key per process). A product block on the same key throws, as on the web.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); STA-3327.
 */
import { ANSWER_BLOCK_CLASSES } from "#answer/constants/answer-block-classes.constant";
import { registerBlocks } from "@stackra/experience";

import { ANSWER_BLOCK_COMPONENTS } from "#native/answer-blocks/answer-block-components.constant";

/** True once the native components are registered. */
let registered = false;

/**
 * Registers the native answer blocks, once.
 *
 * @example
 * registerAnswerBlocks(); // a second call does nothing
 */
export function registerAnswerBlocks(): void {
  if (registered) return;
  registerBlocks(
    ANSWER_BLOCK_CLASSES.map(([key, block]) => ({
      key,
      block,
      component: ANSWER_BLOCK_COMPONENTS[key as keyof typeof ANSWER_BLOCK_COMPONENTS],
    })),
  );
  registered = true;
}
