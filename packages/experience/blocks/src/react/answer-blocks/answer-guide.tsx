/**
 * Stackra file contract:
 * Purpose: `AnswerGuide`, the web renderer of `answer.guide`: a guide's title and steps, and Show me, which hands
 *          its anchor to the host to start the guide on the page.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { Button } from "@stackra/ui/react";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** A guide through the page. */
export function AnswerGuide({
  anchor,
  title,
  steps,
}: AnswerBlockProps<"answer.guide">): ReactElement {
  const t = useBlocksText();
  const { startGuide } = useContext(AssistantHostContext);
  return (
    <section
      aria-label={title}
      data-slot="answer-guide"
      data-anchor={anchor}
      className="grid gap-2 text-sm"
    >
      <span dir="auto" className="font-medium">
        {title}
      </span>
      {steps === undefined || steps.length === 0 ? null : (
        <ol className="m-0 grid gap-1 ps-5">
          {steps.map((step) => (
            <li key={step} dir="auto">
              {step}
            </li>
          ))}
        </ol>
      )}
      {startGuide === undefined ? null : (
        <Button
          size="sm"
          variant="secondary"
          onPress={() => startGuide(anchor)}
          className="justify-self-start"
        >
          {t(K.guide_start)}
        </Button>
      )}
    </section>
  );
}
