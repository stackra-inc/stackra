/**
 * Stackra file contract:
 * Purpose: `NativeAnswerRecordList`, the phone's `answer.record_list`: records with a title, subtitle and status, each with Open when the host can open a record.
 * Boundary: a document block; Open hands the record's handle (`r1`, never an id) to the host's `openRecord`.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { Button, Cluster, Stack, Text } from "@stackra/ui/native";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** A list of records, on a phone. */
export function NativeAnswerRecordList({
  items,
}: AnswerBlockProps<"answer.record_list">): ReactElement {
  const t = useNativeBlocksText();
  const { openRecord } = useContext(AssistantHostContext);
  return (
    <Stack testID="answer-record-list" accessibilityLabel={t(K.records)} gap="sm">
      {items.map((item) => (
        <Cluster key={item.handle} gap="sm" align="center" justify="between">
          <Stack gap="xs" className="min-w-0 flex-1">
            <Text type="small">{refText(item.title)}</Text>
            {item.subtitle === undefined ? null : (
              <Text type="small" tone="muted">
                {refText(item.subtitle)}
              </Text>
            )}
          </Stack>
          {item.status === undefined ? null : (
            <Text type="small" tone="muted">
              {item.status}
            </Text>
          )}
          {openRecord === undefined ? null : (
            <Button size="sm" variant="tertiary" onPress={() => openRecord(item.handle)}>
              {t(K.open)}
            </Button>
          )}
        </Cluster>
      ))}
    </Stack>
  );
}
