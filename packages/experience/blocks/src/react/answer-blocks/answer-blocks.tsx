/**
 * Stackra file contract:
 * Purpose: `AnswerBlocks`, one answer's generative UI on the web: the `data-blocks` part's document drawn through
 *          `@stackra/experience`'s `DocumentRenderer` with catalogue v1's web components, inside a boundary that shows
 *          "part of this answer couldn't be shown" if the renderer refuses a node.
 * Boundary: registers the catalogue before its first draw (`registerAnswerBlocks`), inside the boundary, so a failed
 *           registration (a key already another class's) costs one answer, never the widget; needs the host's container to bind
 *           the web `Renderer` (the generated wiring does). A catalogue other than "1.0" is not drawn, never drawn
 *           wrong (ADR 0110 decision 1). The blocks' verbs go to the host through `AssistantHostContext`.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32, amendment of 2026-12-05); ADR 0110 (decisions 1 and 6).
 */
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { AnswerBoundary } from "#react/answer-blocks/answer-boundary";
import type { AnswerBlocksProps } from "#react/answer-blocks/answer-blocks.props";
import { AnswerDocument } from "#react/answer-blocks/answer-document";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** One answer's blocks. */
export function AnswerBlocks({ part }: AnswerBlocksProps): ReactElement {
  const t = useBlocksText();
  const notShown = (
    <p role="alert" data-slot="answer-not-shown" className="m-0 text-sm text-danger">
      {t(K.part_not_shown)}
    </p>
  );
  return (
    <div data-slot="answer-blocks" data-catalogue={part.catalogue} className="grid gap-3">
      {part.catalogue === "1.0" ? (
        <AnswerBoundary fallback={notShown}>
          <AnswerDocument blocks={part.blocks} />
        </AnswerBoundary>
      ) : (
        notShown
      )}
    </div>
  );
}
