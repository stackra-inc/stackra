/**
 * Stackra file contract:
 * Purpose: `AnswerRecordList`, the web renderer of `answer.record_list`: up to eight records, each with its title,
 *          subtitle and status, opened through the host by its handle.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { Button } from "@stackra/ui/react";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** A short list of records. */
export function AnswerRecordList({ items }: AnswerBlockProps<"answer.record_list">): ReactElement {
  const t = useBlocksText();
  const { openRecord } = useContext(AssistantHostContext);
  return (
    <ul
      aria-label={t(K.records)}
      data-slot="answer-record-list"
      className="m-0 grid list-none gap-2 p-0"
    >
      {items.map((item) => (
        <li key={item.handle} data-handle={item.handle} className="flex items-center gap-2 text-sm">
          <span className="grid min-w-0 flex-1">
            <span dir="auto" className="font-medium">
              {refText(item.title)}
            </span>
            {item.subtitle === undefined ? null : (
              <span dir="auto" className="text-xs text-muted">
                {refText(item.subtitle)}
              </span>
            )}
          </span>
          {item.status === undefined ? null : (
            <span dir="auto" className="text-xs text-muted">
              {item.status}
            </span>
          )}
          {openRecord === undefined ? null : (
            <Button size="sm" variant="tertiary" onPress={() => openRecord(item.handle)}>
              {t(K.open)}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
