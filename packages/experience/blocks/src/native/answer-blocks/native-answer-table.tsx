/**
 * Stackra file contract:
 * Purpose: `NativeAnswerTable`, the phone's `answer.table`: the answer's rows in a scrolling table, and Show all when the host can open the full list.
 * Boundary: a document block; columns and items come from `tableItemsOf`, shared with the web. Show all hands the list's handle to the host's `openRecord`; without that verb it is not drawn.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { Button, Stack, Table, Text } from "@stackra/ui/native";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { tableItemsOf } from "#core/functions/table-items-of.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** A table of the answer's rows, on a phone. */
export function NativeAnswerTable(props: AnswerBlockProps<"answer.table">): ReactElement {
  const t = useNativeBlocksText();
  const { openRecord } = useContext(AssistantHostContext);
  const { columns, items } = tableItemsOf(props);
  return (
    <Stack testID="answer-table" gap="sm">
      <Table
        label={t(K.table)}
        columns={columns}
        items={items}
        renderCell={(item, column) => (
          <Text type="small">{(item as (typeof items)[number]).cells[column.id]}</Text>
        )}
      />
      {props.more === undefined || openRecord === undefined ? null : (
        <Button size="sm" variant="tertiary" onPress={() => openRecord(props.more as string)}>
          {t(K.show_all)}
        </Button>
      )}
    </Stack>
  );
}
