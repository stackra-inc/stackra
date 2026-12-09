/**
 * Stackra file contract:
 * Purpose: the native `AssistantDraftReview`: the text before and the assistant's draft after, with Accept, Edit (the draft becomes
 *          an editable area, then Accept takes the edit) and Discard; working, a shimmer and Stop; on error, the
 *          message and Try again.
 * Boundary: nothing reaches the field until Accept (ADR 0021). The platform Text lays out each text in its own
 *           script's direction.
 * Runtime: react-native
 * Governing contract: ADR 0507 (the draft review); ADR 0021; WCAG 2.2 SC 4.1.3.
 */
import { Label, TextArea, TextField } from "heroui-native";
import { useState, type ReactElement } from "react";
import { View } from "react-native";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { Button } from "#native/button/button";
import { Shimmer } from "#native/shimmer/shimmer";
import { AssistantMark } from "#native/assistant-mark/assistant-mark";
import { AssistantStatusLine } from "#native/assistant-status-line/assistant-status-line";
import { Text } from "#native/text/text";
import type { AssistantDraftReviewProps } from "#native/assistant-draft-review/assistant-draft-review.props";

/** K: the assistant words. */
const K = ASSISTANT_KEYS.ui.assistant;

/** The assistant's draft beside the text it would replace. */
export function AssistantDraftReview({
  before,
  after,
  status = "ready",
  onAccept,
  onDiscard,
  onStop,
  onRetry,
  title,
  className,
}: AssistantDraftReviewProps): ReactElement {
  const t = useAssistantText();
  const heading = title ?? t(K.after);
  const [edited, setEdited] = useState<string | null>(null);
  return (
    <View
      testID="assistant-draft-review"
      accessibilityLabel={heading}
      className={[
        "gap-3 rounded-[var(--radius-container)] border border-separator bg-surface p-3",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <View className="flex-row items-center gap-2">
        <AssistantMark size="sm" status={status} />
        <Text type="small">{heading}</Text>
      </View>
      {status === "working" ? (
        <>
          <Shimmer kind="block" lines={2} />
          <AssistantStatusLine status="working" onStop={onStop} />
        </>
      ) : status === "error" ? (
        <AssistantStatusLine status="error" onRetry={onRetry} />
      ) : (
        <>
          {before.trim() === "" ? null : (
            <View className="gap-1">
              <Text type="caption" tone="muted">
                {t(K.before)}
              </Text>
              <Text type="small" tone="muted">
                {before}
              </Text>
            </View>
          )}
          {edited === null ? (
            <View className="gap-1">
              <Text type="caption" tone="muted">
                {t(K.after)}
              </Text>
              <Text type="small">{after}</Text>
            </View>
          ) : (
            <TextField>
              <Label>{t(K.after)}</Label>
              <TextArea
                accessibilityLabel={t(K.after)}
                value={edited}
                onChangeText={setEdited}
                numberOfLines={4}
              />
            </TextField>
          )}
          <View className="flex-row flex-wrap gap-2">
            <Button size="sm" onPress={() => onAccept(edited ?? after)}>
              {t(K.accept)}
            </Button>
            {edited === null ? (
              <Button size="sm" variant="secondary" onPress={() => setEdited(after)}>
                {t(K.edit)}
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onPress={onDiscard}>
              {t(K.discard)}
            </Button>
          </View>
        </>
      )}
    </View>
  );
}
