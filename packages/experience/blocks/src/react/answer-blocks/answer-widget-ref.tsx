/**
 * Stackra file contract:
 * Purpose: `AnswerWidgetRef`, the web renderer of `answer.widget_ref`: a pointer to a dashboard widget, with a
 *          button that hands its key and filters to the host to open.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`). The widget itself is the host's; nothing of it is drawn here.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import type { Json } from "@stackra/contracts";
import { Button } from "@stackra/ui/react";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** A dashboard widget the answer points to. */
export function AnswerWidgetRef({
  widgetKey,
  filters,
}: AnswerBlockProps<"answer.widget_ref">): ReactElement | null {
  const t = useBlocksText();
  const { openWidget } = useContext(AssistantHostContext);
  if (openWidget === undefined) return null;
  return (
    <div data-slot="answer-widget-ref" data-widget={widgetKey}>
      <Button
        size="sm"
        variant="secondary"
        onPress={() => openWidget(widgetKey, filters as Readonly<Record<string, Json>> | undefined)}
      >
        {t(K.open_widget)}
      </Button>
    </div>
  );
}
