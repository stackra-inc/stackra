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
import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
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
  // Each row's cells live apart from its id, so a column keyed `id` (or two equal cells) never collides with the
  // collection key; the row's place is its id.
  const items = rows.map((row, index) => ({
    id: `row-${index}`,
    cells: Object.fromEntries(columns.map((column, at) => [column.key, refText(row[at])])),
  }));
  return (
    <div data-slot="answer-table" className="grid gap-2">
      <Table
        label={t(K.table)}
        columns={columns.map((column, at) => ({
          id: column.key,
          label: column.label,
          isRowHeader: at === 0,
          align: column.kind === "number" || column.kind === "money" ? "end" : "start",
        }))}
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
