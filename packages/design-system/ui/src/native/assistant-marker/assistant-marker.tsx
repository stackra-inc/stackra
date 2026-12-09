/**
 * Stackra file contract:
 * Purpose: the native `AssistantMarker`: the AI-made marker, the assistant's mark and "Made with AI" on content the assistant made, or a
 *          warning-toned "Filled by AI, check it" on a field the assistant filled that the person has not checked.
 * Boundary: a label only; whether content is the assistant's is the caller's record (ADR 0360 decision 11).
 * Runtime: react-native
 * Governing contract: ADR 0507; ADR 0360 (decision 11); WCAG 2.2 SC 1.4.1 (the words, not the colour).
 */
import type { ReactElement } from "react";
import { View } from "react-native";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { AssistantMark } from "#native/assistant-mark/assistant-mark";
import { Text } from "#native/text/text";
import type { AssistantMarkerProps } from "#native/assistant-marker/assistant-marker.props";

/** The AI-made marker. */
export function AssistantMarker({
  needsReview = false,
  label,
  className,
}: AssistantMarkerProps): ReactElement {
  const t = useAssistantText();
  return (
    <View
      testID="assistant-marker"
      className={[
        "flex-row items-center gap-1 self-start rounded-[var(--radius-pill)] px-2 py-0.5",
        needsReview ? "bg-warning-soft" : "bg-default",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <AssistantMark size="sm" />
      <Text
        type="caption"
        {...(needsReview ? { tone: "warning" as const } : { className: "text-assistant-name" })}
      >
        {label ??
          t(needsReview ? ASSISTANT_KEYS.ui.assistant.review : ASSISTANT_KEYS.ui.assistant.made)}
      </Text>
    </View>
  );
}
