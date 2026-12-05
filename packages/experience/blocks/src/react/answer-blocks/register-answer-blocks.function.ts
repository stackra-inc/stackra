/**
 * Stackra file contract:
 * Purpose: `registerAnswerBlocks()`, registers catalogue v1 on the web: each block class of `./answer` with its web
 *          component, under its `answer.<name>` key, so `DocumentRenderer` can draw an answer document.
 * Boundary: writes `@stackra/experience`'s process-wide block table through `registerBlocks`; safe to call again (the
 *           same class under the same key is accepted). `AnswerBlocks` calls it before its first draw, so a host needs
 *           no wiring of its own.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0270 (decision 3: the palette is code).
 */
import { ANSWER_BLOCK_CLASSES } from "#answer/constants/answer-block-classes.constant";
import { registerBlocks } from "@stackra/experience";

import { ANSWER_BLOCK_COMPONENTS } from "#react/answer-blocks/answer-block-components.constant";

/** True once catalogue v1 is in the block table. */
let registered = false;

/**
 * Registers catalogue v1's web components.
 *
 * @example
 * registerAnswerBlocks(); // then <DocumentRenderer document={part.blocks} />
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
