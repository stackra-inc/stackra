/**
 * Stackra file contract:
 * Purpose: `AssistantHostContext`, the host's verbs (`AssistantHost`) for the blocks below the widget, plus `prompt`,
 *          which sends a follow-up question as the person's next message, and `reply`, which answers a question the
 *          assistant asked back.
 * Boundary: a React context with an empty default: outside a widget, a block offers no host control and a prompt goes
 *           nowhere. `AssistantWidget` provides the host's verbs; `AssistantThread` adds `prompt` and `reply` from
 *           `useAssistant`.
 * Runtime: browser
 * Governing contract: ADR 0538 (decision 32).
 */
import type { AskReply } from "@stackra/ai/contracts";
import { createContext } from "react";

import type { AssistantHost } from "#react/assistant-host/assistant-host.type";

/** The host's verbs, the follow-up prompt and the reply to an ask. */
export const AssistantHostContext = createContext<
  AssistantHost & {
    readonly prompt?: ((text: string) => void) | undefined;
    readonly reply?: ((reply: AskReply) => boolean) | undefined;
  }
>({});
