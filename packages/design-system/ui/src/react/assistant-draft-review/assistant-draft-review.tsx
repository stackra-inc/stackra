/**
 * Stackra file contract:
 * Purpose: the web `AssistantDraftReview`: the text before and the assistant's draft after, with Accept, Edit (the draft becomes
 *          an editable area, then Accept takes the edit) and Discard; working, a shimmer and Stop; on error, the
 *          message and Try again.
 * Boundary: a named region; nothing reaches the field until Accept (ADR 0021). Each text keeps its own direction
 *           (`dir="auto"`), so an Arabic draft reads right to left in an English screen and back.
 * Runtime: browser
 * Governing contract: ADR 0507 (the draft review); ADR 0021 (AI drafts, the person applies); WCAG 2.2 SC 1.3.1,
 *          2.1.1, 4.1.3.
 */
import { cn, Label, TextArea as HeroTextArea, TextField as HeroTextField } from "@heroui/react";
import { useState, type ReactElement } from "react";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { Button } from "#react/button/button";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { Shimmer } from "#react/shimmer/shimmer";
import { AssistantMark } from "#react/assistant-mark/assistant-mark";
import { AssistantStatusLine } from "#react/assistant-status-line/assistant-status-line";
import type { AssistantDraftReviewProps } from "#react/assistant-draft-review/assistant-draft-review.props";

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
    <section
      aria-label={heading}
      data-slot="assistant-draft-review"
      data-status={status}
      className={
        cn(
          "grid gap-3 rounded-[var(--radius-container)] border border-separator bg-surface p-3",
          className,
        ) ?? ""
      }
    >
      <header className="flex items-center gap-2 text-sm font-medium">
        <AssistantMark size="sm" status={status} />
        <span>{heading}</span>
      </header>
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
            <div className="grid gap-1">
              <span className="text-xs font-medium text-muted">{t(K.before)}</span>
              <p dir="auto" className="m-0 whitespace-pre-wrap text-sm text-muted">
                {before}
              </p>
            </div>
          )}
          <div className="grid gap-1">
            {edited === null ? (
              <>
                <span className="text-xs font-medium text-muted">{t(K.after)}</span>
                <p dir="auto" className="m-0 whitespace-pre-wrap text-sm">
                  {after}
                </p>
              </>
            ) : (
              <HeroTextField value={edited} onChange={setEdited} fullWidth>
                <Label>{t(K.after)}</Label>
                <HeroTextArea dir="auto" rows={4} />
              </HeroTextField>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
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
          </div>
        </>
      )}
    </section>
  );
}
