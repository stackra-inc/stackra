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
import { ANSWER_HANDLE_SCHEMA } from "@stackra/ai/contracts";
import { Button } from "@stackra/ui/react";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { navigateTargetOf } from "#core/functions/navigate-target-of.function";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** Buttons that hand a verb to the host. */
export function AnswerActions({ items }: AnswerBlockProps<"answer.actions">): ReactElement {
  const t = useBlocksText();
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
        if (run === undefined) return null;
        // A navigate target is the model's: only an app path or an allowed https URL opens, and an external one names
        // its destination beside the label, so a label cannot hide where it leads.
        const link =
          item.action === "navigate"
            ? navigateTargetOf(item.target, host.allowedOrigins)
            : undefined;
        if (item.action === "navigate" && link === undefined) return null;
        // A record is opened only by a handle (`r1`), never an id or a path; a page action only by a key the page
        // offers now (`pageActions`).
        if (item.action === "open_record" && !ANSWER_HANDLE_SCHEMA.safeParse(item.target).success)
          return null;
        if (item.action === "page_action" && !(host.pageActions ?? []).includes(item.target))
          return null;
        return (
          <Button
            key={`${item.action}:${item.target}`}
            size="sm"
            variant="secondary"
            onPress={() => run(link?.href ?? item.target)}
            data-action={item.action}
          >
            <span dir="auto">{item.label}</span>
            {link?.external === undefined ? null : (
              <span data-slot="answer-action-destination" className="text-xs text-muted">
                {t(K.opens, { host: link.external })}
              </span>
            )}
          </Button>
        );
      })}
    </div>
  );
}
