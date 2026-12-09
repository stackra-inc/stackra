/**
 * Stackra file contract:
 * Purpose: the native `AssistantAskBox`: the "ask in words" box. The person writes (or pastes) what they want, the assistant works
 *          (shimmer, Stop), and the structured proposal is drawn under it with Apply and Discard; nothing found says
 *          so; an error offers Try again.
 * Boundary: the proposal is the caller's to draw and apply (ADR 0021); the box holds only the words and the task. A
 *           single-line box sends on the keyboard's submit key.
 * Runtime: react-native
 * Governing contract: ADR 0507 (ask in words); WCAG 2.2 SC 3.3.2, 4.1.3.
 */
import { Input, TextArea, TextField } from "heroui-native";
import { useState, type ReactElement } from "react";
import { View } from "react-native";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { useAssistantTask } from "#react/hooks/use-assistant-task";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { Button } from "#native/button/button";
import { AssistantButton } from "#native/assistant-button/assistant-button";
import { AssistantStatusLine } from "#native/assistant-status-line/assistant-status-line";
import { Text } from "#native/text/text";
import type { AssistantAskBoxProps } from "#native/assistant-ask-box/assistant-ask-box.props";

/** K: the assistant words. */
const K = ASSISTANT_KEYS.ui.assistant;

/** Ask AI in words; review its proposal. */
export function AssistantAskBox<TProposal>({
  onAsk,
  renderProposal,
  onApply,
  onDiscard,
  label,
  placeholder,
  isMultiline = false,
  isAutoFocus = false,
  className,
}: AssistantAskBoxProps<TProposal>): ReactElement {
  const t = useAssistantText();
  const [text, setText] = useState("");
  const task = useAssistantTask<TProposal | null>();
  const name = label ?? t(K.ask);
  const send = () => {
    const words = text.trim();
    if (words !== "") task.run((signal) => onAsk(words, signal));
  };
  // HeroUI Native's own fields, not the house ones: the house fields carry the assistant themselves (a cycle, and no assistant in the assistant).
  const field = {
    accessibilityLabel: name,
    value: text,
    onChangeText: setText,
    placeholder: placeholder ?? t(K.ask_placeholder),
    autoFocus: isAutoFocus,
  };
  return (
    <View testID="assistant-ask-box" className={["gap-3", className].filter(Boolean).join(" ")}>
      <TextField>
        {isMultiline ? (
          <TextArea {...field} numberOfLines={4} />
        ) : (
          <Input {...field} returnKeyType="send" onSubmitEditing={send} />
        )}
      </TextField>
      <AssistantButton
        label={name}
        status={task.status}
        isDisabled={text.trim() === "" || task.status === "working"}
        onPress={send}
      />
      <AssistantStatusLine status={task.status} onStop={task.stop} onRetry={task.retry} />
      {task.status === "ready" && task.result === null ? (
        <Text type="small" tone="muted" accessibilityLiveRegion="polite">
          {t(K.no_proposal)}
        </Text>
      ) : null}
      {task.status === "ready" && task.result != null ? (
        <View
          accessibilityLabel={t(K.proposal)}
          className="gap-2 rounded-[var(--radius-container)] border border-dashed border-assistant-glow-mid p-3"
        >
          <Text type="caption" className="text-assistant-name">
            {t(K.proposal)}
          </Text>
          {renderProposal(task.result)}
          <View className="flex-row flex-wrap gap-2">
            <Button
              size="sm"
              onPress={() => {
                if (task.result != null) onApply(task.result);
                task.reset();
                setText("");
              }}
            >
              {t(K.apply)}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                task.reset();
                onDiscard?.();
              }}
            >
              {t(K.discard)}
            </Button>
          </View>
        </View>
      ) : null}
    </View>
  );
}
