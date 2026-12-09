/**
 * Stackra file contract:
 * Purpose: the native `AssistantFieldAssist`: the assistant inside a text field: the icon-only `AssistantMenu` at the input's end once
 *          the field has had focus, then the chosen action's preview under it: a draft box for an empty field, the
 *          draft review for a text action, or ghost text for "Continue writing".
 * Boundary: internal to the native TextField and TextArea. Nothing reaches the field until the person accepts
 *           (ADR 0021); Stop and Discard leave it as it was.
 * Runtime: react-native
 * Governing contract: ADR 0507 (decisions 1, 2 and 6: icons on focus inside fields); ADR 0021.
 */
import { useState, type ReactElement } from "react";
import { View } from "react-native";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { useAssistantTask } from "#react/hooks/use-assistant-task";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { useDesignSystem } from "#native/design-system-provider/use-design-system";
import { AssistantAskBox } from "#native/assistant-ask-box/assistant-ask-box";
import { AssistantDraftReview } from "#native/assistant-draft-review/assistant-draft-review";
import { AssistantGhostText } from "#native/assistant-ghost-text/assistant-ghost-text";
import { AssistantMenu } from "#native/assistant-menu/assistant-menu";
import { AssistantStatusLine } from "#native/assistant-status-line/assistant-status-line";
import { Text } from "#native/text/text";
import type { AssistantFieldAssistProps } from "#native/assistant-field-assist/assistant-field-assist.props";

/** K: the assistant words. */
const K = ASSISTANT_KEYS.ui.assistant;

/** The assistant's menu and preview around a field's input. */
export function AssistantFieldAssist({
  slot,
  field,
  text,
  onAccept,
  isShown,
  hasContinue = false,
  children,
}: AssistantFieldAssistProps): ReactElement {
  const t = useAssistantText();
  const { locale } = useDesignSystem();
  const task = useAssistantTask<string>();
  const [mode, setMode] = useState<"draft" | "review" | "ghost" | null>(null);
  const done = () => {
    task.reset();
    setMode(null);
  };
  const accept = (next: string) => {
    onAccept(next);
    done();
  };
  const choose = (action: string) => {
    if (action === "draft") return setMode("draft");
    setMode(action === "continue" ? "ghost" : "review");
    task.run((signal) =>
      action === "continue"
        ? slot.run("continue", { text, locale, field }, signal)
        : slot.run("transform", { text, action, locale, field }, signal),
    );
  };
  return (
    <>
      <View className="flex-row items-end gap-2">
        <View className="flex-1">{children}</View>
        {isShown ? (
          <AssistantMenu
            isIconOnly
            text={text}
            hasContinue={hasContinue}
            actions={slot.actions}
            status={task.status}
            onAction={choose}
          />
        ) : null}
      </View>
      {mode === "draft" ? (
        <AssistantAskBox
          label={t(K.draft)}
          placeholder={t(K.draft_placeholder)}
          isAutoFocus
          onAsk={(prompt, signal) => slot.run("draft", { prompt, locale, field }, signal)}
          renderProposal={(draft) => <Text type="small">{draft}</Text>}
          onApply={accept}
          onDiscard={done}
        />
      ) : null}
      {mode === "review" ? (
        <AssistantDraftReview
          before={text}
          after={task.result ?? ""}
          status={task.status}
          onAccept={accept}
          onDiscard={done}
          onStop={done}
          onRetry={task.retry}
        />
      ) : null}
      {mode === "ghost" ? (
        task.status === "ready" ? (
          <AssistantGhostText
            value={text}
            suggestion={task.result ?? ""}
            onAccept={accept}
            onDismiss={done}
          >
            {null}
          </AssistantGhostText>
        ) : (
          <AssistantStatusLine status={task.status} onStop={done} onRetry={task.retry} />
        )
      ) : null}
    </>
  );
}
