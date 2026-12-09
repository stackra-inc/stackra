/**
 * Stackra file contract:
 * Purpose: the web `AssistantAskBox`: the "ask in words" box. The person writes (or pastes) what they want, the assistant works
 *          (shimmer, Stop), and the structured proposal is drawn under it with Apply and Discard; nothing found says
 *          so; an error offers Try again.
 * Boundary: the proposal is the caller's to draw and to apply (ADR 0021); the box holds only the words and the task.
 *           Enter sends a single-line box; a multi-line one sends with its button (or Cmd/Ctrl+Enter).
 * Runtime: browser
 * Governing contract: ADR 0507 (ask in words: natural language in, structured proposal out); WCAG 2.2 SC 2.1.1,
 *          3.3.2, 4.1.3.
 */
import { cn, Input, TextArea as HeroTextArea, TextField as HeroTextField } from "@heroui/react";
import { useState, type KeyboardEvent, type ReactElement } from "react";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { Button } from "#react/button/button";
import { useAssistantTask } from "#react/hooks/use-assistant-task";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { AssistantButton } from "#react/assistant-button/assistant-button";
import { AssistantStatusLine } from "#react/assistant-status-line/assistant-status-line";
import type { AssistantAskBoxProps } from "#react/assistant-ask-box/assistant-ask-box.props";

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
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    if (!isMultiline || event.metaKey || event.ctrlKey) {
      event.preventDefault();
      send();
    }
  };
  const hint = placeholder ?? t(K.ask_placeholder);
  // The box opens where the person just asked for it (a popover, a field's draft), so it takes the focus.
  const focus = isAutoFocus ? { autoFocus: true } : {};
  return (
    <div data-slot="assistant-ask-box" className={cn("grid gap-3", className) ?? ""}>
      <div className={cn("flex gap-2", isMultiline ? "flex-col" : "items-center") ?? ""}>
        <div className="min-w-0 flex-1">
          <HeroTextField aria-label={name} value={text} onChange={setText} fullWidth>
            {isMultiline ? (
              <HeroTextArea rows={4} placeholder={hint} onKeyDown={onKeyDown} {...focus} />
            ) : (
              <Input placeholder={hint} onKeyDown={onKeyDown} {...focus} />
            )}
          </HeroTextField>
        </div>
        <AssistantButton
          label={name}
          size="md"
          status={task.status}
          isDisabled={text.trim() === "" || task.status === "working"}
          onPress={send}
          className={isMultiline ? "self-end" : ""}
        />
      </div>
      <AssistantStatusLine status={task.status} onStop={task.stop} onRetry={task.retry} />
      {task.status === "ready" && task.result === null ? (
        <p role="status" className="m-0 text-sm text-muted">
          {t(K.no_proposal)}
        </p>
      ) : null}
      {task.status === "ready" && task.result != null ? (
        <section
          aria-label={t(K.proposal)}
          className="grid gap-2 rounded-[var(--radius-container)] border border-dashed border-[var(--assistant-glow-mid)] p-3"
        >
          <span className="text-xs font-medium text-[var(--assistant-name)]">{t(K.proposal)}</span>
          {renderProposal(task.result)}
          <div className="flex flex-wrap gap-2">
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
          </div>
        </section>
      ) : null}
    </div>
  );
}
