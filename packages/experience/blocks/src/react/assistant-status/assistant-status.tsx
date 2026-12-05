/**
 * Stackra file contract:
 * Purpose: `AssistantStatus`, the assistant's state line: connecting, answering, the decisions waiting, offline, a
 *          failed turn or a closed conversation, and the server's last refusal in plain words; nothing while idle.
 * Boundary: a block under `AssistantProvider` (it reads `useAssistant`). A polite, atomic live region that is always
 *           in the page, so a change of state is announced once and never by colour alone (WCAG 2.2 SC 4.1.3, 1.4.1).
 *           `data-state` and `data-refusal` carry the codes for themes, tests and agents (STA-3297).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 12, 15 and 32); Academorix ADR 0083's states, taken into the kit by the
 *                     approved plan, section 2.1; WCAG 2.2 SC 4.1.3.
 */
import { AssistantClientState } from "@stackra/ai/client";
import type { AssistantRefusal } from "@stackra/ai/contracts";
import { useAssistant } from "@stackra/ai/hooks";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AssistantStatusProps } from "#react/assistant-status/assistant-status.props";
import { useAssistantIdentity } from "#react/hooks/use-assistant-identity";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** The words of a refusal code; the template type makes a code without words a type error. */
const refusalKey = (code: AssistantRefusal) => K[`refused_${code}`];

/** The assistant's state, in words. */
export function AssistantStatus({ className }: AssistantStatusProps): ReactElement {
  const { state, decisions, refusal } = useAssistant();
  const { name, t } = useAssistantIdentity();
  let words: string | null = null;
  if (refusal !== undefined) words = t(refusalKey(refusal));
  else if (state === AssistantClientState.Connecting) words = t(K.status_connecting);
  else if (state === AssistantClientState.Streaming) words = t(K.status_streaming, { name });
  else if (state === AssistantClientState.WaitingDecision)
    words = t(K.status_waiting_decision, { count: decisions.length });
  else if (state === AssistantClientState.Offline) words = t(K.status_offline);
  else if (state === AssistantClientState.Error) words = t(K.status_error);
  else if (state === AssistantClientState.Closed) words = t(K.status_closed);
  return (
    <p
      role="status"
      aria-atomic="true"
      data-slot="assistant-status"
      data-state={state}
      data-refusal={refusal}
      className={["m-0 min-h-5 text-sm text-muted empty:hidden", className]
        .filter(Boolean)
        .join(" ")}
    >
      {words}
    </p>
  );
}
