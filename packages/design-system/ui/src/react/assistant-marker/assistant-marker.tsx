/**
 * Stackra file contract:
 * Purpose: the web `AssistantMarker`: the AI-made marker, the assistant's mark and "Made with AI" on content the assistant made, or a
 *          warning-toned "Filled by AI, check it" on a field the assistant filled that the person has not checked.
 * Boundary: a label only; whether content is the assistant's is the caller's record (ADR 0360 decision 11's provenance).
 * Runtime: browser
 * Governing contract: ADR 0507; ADR 0360 (decision 11: the AI marker); WCAG 2.2 SC 1.4.1 (the words, not the colour).
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { AssistantMark } from "#react/assistant-mark/assistant-mark";
import type { AssistantMarkerProps } from "#react/assistant-marker/assistant-marker.props";

/** The AI-made marker. */
export function AssistantMarker({
  needsReview = false,
  label,
  className,
}: AssistantMarkerProps): ReactElement {
  const t = useAssistantText();
  return (
    <span
      data-slot="assistant-marker"
      data-review={needsReview || undefined}
      className={
        cn(
          "inline-flex w-fit items-center gap-1 rounded-[var(--radius-pill)] px-2 py-0.5 text-xs font-medium",
          needsReview
            ? "bg-warning-soft text-warning-soft-foreground"
            : "bg-default text-[var(--assistant-name)]",
          className,
        ) ?? ""
      }
    >
      <AssistantMark size="sm" />
      {label ??
        t(needsReview ? ASSISTANT_KEYS.ui.assistant.review : ASSISTANT_KEYS.ui.assistant.made)}
    </span>
  );
}
