/**
 * Stackra file contract:
 * Purpose: the native `AssistantStatusLine`: the one state line of every assistant part: working (the shimmer words and Stop),
 *          error (the message and Try again); nothing while idle or ready.
 * Boundary: a polite live region, so the change is read without moving focus.
 * Runtime: react-native
 * Governing contract: ADR 0507 (one working, stop, retry and error set); WCAG 2.2 SC 4.1.3.
 */
import type { ReactElement } from "react";
import { View } from "react-native";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { Button } from "#native/button/button";
import { Shimmer } from "#native/shimmer/shimmer";
import { AssistantMark } from "#native/assistant-mark/assistant-mark";
import { Text } from "#native/text/text";
import type { AssistantStatusLineProps } from "#native/assistant-status-line/assistant-status-line.props";

/** K: the assistant words. */
const K = ASSISTANT_KEYS.ui.assistant;

/** The assistant's working and error line. */
export function AssistantStatusLine({
  status,
  onStop,
  onRetry,
  errorMessage,
  workingLabel,
  className,
}: AssistantStatusLineProps): ReactElement {
  const t = useAssistantText();
  return (
    <View
      testID="assistant-status"
      accessibilityLiveRegion="polite"
      className={["min-h-8 flex-row flex-wrap items-center gap-2", className]
        .filter(Boolean)
        .join(" ")}
    >
      {status === "working" ? (
        <>
          <AssistantMark size="sm" status="working" />
          <Shimmer>{workingLabel ?? t(K.working)}</Shimmer>
          {onStop ? (
            <Button size="sm" variant="ghost" startIcon="square" onPress={onStop}>
              {t(K.stop)}
            </Button>
          ) : null}
        </>
      ) : null}
      {status === "error" ? (
        <>
          <AssistantMark size="sm" status="error" />
          <Text type="small" tone="danger">
            {errorMessage ?? t(K.error)}
          </Text>
          {onRetry ? (
            <Button size="sm" variant="secondary" startIcon="rotate-ccw" onPress={onRetry}>
              {t(K.retry)}
            </Button>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
