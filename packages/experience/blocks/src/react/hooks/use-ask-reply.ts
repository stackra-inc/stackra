/**
 * Stackra file contract:
 * Purpose: `useAskReply(ask, onReply)`, what both assistants' question cards share: whether the reply was sent, and
 *          `submit`, which turns the questionnaire's answers into the reply (`askReplyOf`) and marks it sent when the
 *          client took it.
 * Boundary: a React hook with no DOM, so the web and native `AssistantAsk` both use it (ADR 0004 §1). A refusal that
 *           names this ask and frees a press (write failed, rate limited, busy) lets the person send again.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 18, amendment of 2026-12-05); STA-3327.
 */
import type { AskPart, AskReply } from "@stackra/ai/contracts";
import { AssistantContext } from "@stackra/ai/hooks";
import { useContext, useEffect, useState } from "react";

import { PRESS_RELEASES } from "#core/constants/press-releases.constant";
import { askReplyOf } from "#core/functions/ask-reply-of.function";

/**
 * The reply state of one ask.
 *
 * @param ask - the checked `data-ask` part.
 * @param onReply - sends the reply; true when the client took it.
 * @returns whether it was sent, and `submit` for the questionnaire's answers.
 * @example
 * const { sent, submit } = useAskReply(ask, onReply);
 */
export function useAskReply(
  ask: AskPart,
  onReply: (reply: AskReply) => boolean,
): {
  readonly sent: boolean;
  readonly submit: (
    answers: Readonly<Record<string, string | readonly string[] | undefined>>,
  ) => void;
} {
  const [sent, setSent] = useState(false);
  const client = useContext(AssistantContext)?.client;
  useEffect(
    () =>
      client?.onRefusal((code, ref) => {
        if (ref === ask.askId && PRESS_RELEASES.has(code)) setSent(false);
      }),
    [client, ask.askId],
  );
  return {
    sent,
    submit: (answers: Readonly<Record<string, string | readonly string[] | undefined>>): void => {
      if (onReply(askReplyOf(ask, answers))) setSent(true);
    },
  };
}
