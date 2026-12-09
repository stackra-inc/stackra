/**
 * Stackra file contract:
 * Purpose: the web `AssistantStatusLine`: the one state line of every assistant part: working (the shimmer words and Stop),
 *          error (the message and Try again); nothing while idle or ready.
 * Boundary: a polite live region, so the change is read without moving focus.
 * Runtime: browser
 * Governing contract: ADR 0507 (one working, stop, retry and error set); WCAG 2.2 SC 4.1.3.
 */
import { cn } from "@heroui/react";
import type { ReactElement } from "react";

import { ASSISTANT_KEYS } from "#core/constants/assistant-keys.constant";
import { Button } from "#react/button/button";
import { useAssistantText } from "#react/hooks/use-assistant-text";
import { Shimmer } from "#react/shimmer/shimmer";
import { AssistantMark } from "#react/assistant-mark/assistant-mark";
import type { AssistantStatusLineProps } from "#react/assistant-status-line/assistant-status-line.props";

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
    <div
      role="status"
      aria-live="polite"
      data-slot="assistant-status"
      data-status={status}
      className={
        cn(
          "flex flex-wrap items-center gap-2 text-sm",
          // Idle or ready, the live region stays, empty and with no height, so a change is still read.
          status === "working" || status === "error" ? "min-h-8" : "",
          className,
        ) ?? ""
      }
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
          <span className="text-danger">{errorMessage ?? t(K.error)}</span>
          {onRetry ? (
            <Button size="sm" variant="secondary" startIcon="rotate-ccw" onPress={onRetry}>
              {t(K.retry)}
            </Button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
