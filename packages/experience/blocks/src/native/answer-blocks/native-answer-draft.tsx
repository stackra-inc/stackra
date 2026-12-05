/**
 * Stackra file contract:
 * Purpose: `NativeAnswerDraft`, the phone's `answer.draft`: a drafted message, email, post or note with its recipients and subject, and Copy.
 * Boundary: a document block; the assistant never sends the draft: Copy puts the body on the clipboard for the person.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { Card, Cluster, CopyButton, Stack, Text } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** The heading for each channel. */
const CHANNEL = Object.freeze({
  message: K.draft_message,
  email: K.draft_email,
  post: K.draft_post,
  note: K.draft_note,
} as const);

/** A draft for the person to copy, on a phone. */
export function NativeAnswerDraft({
  channel,
  to,
  subject,
  body,
}: AnswerBlockProps<"answer.draft">): ReactElement {
  const t = useNativeBlocksText();
  return (
    <Card testID="answer-draft">
      <Stack gap="sm" className="p-3">
        <Cluster justify="between" align="center">
          <Text type="small" accessibilityRole="header">
            {t(CHANNEL[channel])}
          </Text>
          <CopyButton value={body} label={t(K.copy)} />
        </Cluster>
        {to === undefined || to.length === 0 ? null : (
          <Text type="small" tone="muted">{`${t(K.to)}: ${to.join(", ")}`}</Text>
        )}
        {subject === undefined ? null : (
          <Text type="small" tone="muted">{`${t(K.subject)}: ${subject}`}</Text>
        )}
        <Text>{body}</Text>
      </Stack>
    </Card>
  );
}
