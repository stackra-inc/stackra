/**
 * Stackra file contract:
 * Purpose: `AnswerActions`, the web renderer of `answer.actions`: up to four buttons that open a record, open a
 *          route, run a page action or send a follow-up, each handed to the host.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`). A verb the host does not handle draws no button. A `navigate` target opens only when it is a
 *           path on the app's own origin or an `https:` URL on the host's `allowedOrigins` (`navigateTargetOf`), and an
 *           external one shows "opens <host>" beside the label; any other target draws no button. `open_record` takes
 *           only a record handle, and `page_action` only a key in the host's `pageActions`.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { Button } from "@stackra/ui/react";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { actionPressOf } from "#core/functions/action-press-of.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** Buttons that hand a verb to the host. */
export function AnswerActions({ items }: AnswerBlockProps<"answer.actions">): ReactElement {
  const t = useBlocksText();
  const host = useContext(AssistantHostContext);
  return (
    <div data-slot="answer-actions" className="flex flex-wrap gap-2">
      {items.map((item) => {
        // The rules live in `actionPressOf`, shared with the phone: an app path or an allowed https URL, a record
        // handle, a page action the page offers now; an external link names its destination beside the label.
        const action = actionPressOf(item, host);
        if (action === undefined) return null;
        return (
          <Button
            key={`${item.action}:${item.target}`}
            size="sm"
            variant="secondary"
            onPress={action.press}
            data-action={item.action}
          >
            <span dir="auto">{item.label}</span>
            {action.external === undefined ? null : (
              <span data-slot="answer-action-destination" className="text-xs text-muted">
                {t(K.opens, { host: action.external })}
              </span>
            )}
          </Button>
        );
      })}
    </div>
  );
}
