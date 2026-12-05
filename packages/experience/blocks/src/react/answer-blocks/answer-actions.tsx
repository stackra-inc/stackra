/**
 * Stackra file contract:
 * Purpose: `AnswerActions`, the web renderer of `answer.actions`: up to four buttons that open a record, open a
 *          route, run a page action or send a follow-up, each handed to the host.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`). A verb the host does not handle draws no button.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { Button } from "@stackra/ui/react";
import { useContext, type ReactElement } from "react";

import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";

/** Buttons that hand a verb to the host. */
export function AnswerActions({ items }: AnswerBlockProps<"answer.actions">): ReactElement {
  const host = useContext(AssistantHostContext);
  const runOf = {
    open_record: host.openRecord,
    navigate: host.navigate,
    page_action: host.runPageAction,
    prompt: host.prompt,
  } as const;
  return (
    <div data-slot="answer-actions" className="flex flex-wrap gap-2">
      {items.map((item) => {
        const run = runOf[item.action];
        return run === undefined ? null : (
          <Button
            key={`${item.action}:${item.target}`}
            size="sm"
            variant="secondary"
            onPress={() => run(item.target)}
          >
            <span dir="auto">{item.label}</span>
          </Button>
        );
      })}
    </div>
  );
}
