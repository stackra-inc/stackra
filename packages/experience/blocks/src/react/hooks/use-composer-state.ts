/**
 * Stackra file contract:
 * Purpose: `useComposerState(maxLength)`, the state both assistant composers share: the text in the box, the reason a
 *          send was refused, `submit` (send through the send rule, clear the box), `onType` (edit the text and clear
 *          the refusal), `addWords` (a dictated phrase joins the text), the dictation adapter the server's rules allow
 *          (or, for a device-only person on a device with no on-device engine, `dictationRefused`), and the client's
 *          status and state.
 * Boundary: a React hook with no DOM, so the web and native composers both use it (ADR 0004 §1). A send whose write
 *           fails before anything streams (write failed, busy, rate limited and the other `SEND_FAILURES`) puts its
 *           text back in an empty box, so the person never loses what they typed. Dictated words land in the box,
 *           never sent unread; the adapter is `useDictation`'s, so a minor's client never gets a cloud one.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 15, 25 and 27); STA-3327; STA-3328.
 */
import type { SendCheck } from "@stackra/ai/client";
import type { DictationPort } from "@stackra/ai/contracts";
import { AssistantContext, useAssistant, useDictation } from "@stackra/ai/hooks";
import type { UseAssistantResult } from "@stackra/ai/hooks";
import { useContext, useEffect, useState } from "react";

import { SEND_FAILURES } from "#core/constants/send-failures.constant";

/** Why a send was refused. */
type SendProblem = Extract<SendCheck, { readonly ok: false }>["reason"];

/**
 * The composer's shared state.
 *
 * @param maxLength - the longest message, or the send rule's default.
 * @returns the text, the refusal, the actions, the dictation adapter, and the client's status and state.
 * @example
 * const { text, onType, submit, problem, port } = useComposerState(maxLength);
 */
export function useComposerState(maxLength: number | undefined): {
  readonly text: string;
  readonly problem: SendProblem | undefined;
  readonly status: UseAssistantResult["status"];
  readonly state: UseAssistantResult["state"];
  readonly stop: () => void;
  readonly port: DictationPort | undefined;
  readonly dictationRefused: boolean;
  readonly submit: (value: string) => void;
  readonly onType: (value: string) => void;
  readonly addWords: (words: string) => void;
} {
  const { send, stop, status, state } = useAssistant(maxLength === undefined ? {} : { maxLength });
  const { port, refusal } = useDictation();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<SendProblem | undefined>(undefined);
  // The text of a send on its way: the box clears at once, and the text comes back if the write fails first.
  const [, setPending] = useState<string | null>(null);
  const client = useContext(AssistantContext)?.client;
  useEffect(() => {
    if (client === undefined) return undefined;
    const offChunk = client.onChunk(() => setPending(null));
    const offRefusal = client.onRefusal((code) => {
      if (!SEND_FAILURES.has(code)) return;
      setPending((held) => {
        if (held !== null) setText((now) => (now === "" ? held : now));
        return null;
      });
    });
    return () => {
      offChunk();
      offRefusal();
    };
  }, [client]);
  return {
    text,
    problem,
    status,
    state,
    stop,
    port,
    dictationRefused: refusal === "device_only",
    submit: (value: string): void => {
      const check = send({ text: value });
      setProblem(check.ok ? undefined : check.reason);
      if (check.ok) {
        setPending(value);
        setText("");
      }
    },
    onType: (value: string): void => {
      setText(value);
      setProblem(undefined);
    },
    addWords: (words: string): void =>
      setText((now) => (now.trim() === "" ? words : `${now} ${words}`)),
  };
}
