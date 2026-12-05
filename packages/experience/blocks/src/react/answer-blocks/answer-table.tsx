/**
 * Stackra file contract:
 * Purpose: `AnswerTable`, the web renderer of `answer.table`: up to eight rows of up to eight columns as
 *          `@stackra/ui`'s `Table`, with Show all handing the rest to the host.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`). Number and money columns align to the inline end.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { Button, Table } from "@stackra/ui/react";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { tableItemsOf } from "#core/functions/table-items-of.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** A small table. */
export function AnswerTable({
  columns,
  rows,
  more,
}: AnswerBlockProps<"answer.table">): ReactElement {
  const t = useBlocksText();
  const { openRecord } = useContext(AssistantHostContext);
  // Rows keyed by place and columns aligned by kind (`tableItemsOf`, shared with the phone).
  const { columns: shown, items } = tableItemsOf({ columns, rows });
  return (
    <div data-slot="answer-table" className="grid gap-2">
      <Table
        label={t(K.table)}
        columns={shown}
        items={items}
        renderCell={(item, column) => (
          <span dir="auto">{(item as (typeof items)[number]).cells[column.id]}</span>
        )}
      />
      {more === undefined || openRecord === undefined ? null : (
        <Button size="sm" variant="tertiary" onPress={() => openRecord(more)}>
          {t(K.show_all)}
        </Button>
      )}
    </div>
  );
}
