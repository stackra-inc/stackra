/**
 * Stackra file contract:
 * Purpose: `AssistantContextValue`, what `AssistantProvider` shares with the hooks: the client, the shared `Chat`, the public
 *          configuration, the host's dictation port, and the page context with its setter.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 14, 15, 17 and 25).
 */
import type { Chat } from "@ai-sdk/react";
import type { UIMessage } from "ai";

import type { AssistantClient } from "#client/types/assistant-client.type";
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";
import type { DictationPort } from "#contracts/types/dictation-port.type";

/** The assistant context. */
export interface AssistantContextValue {
  /** The headless client. */
  readonly client: AssistantClient;

  /** The one `useChat` store of this assistant, shared by every `useAssistant` below the provider. */
  readonly chat: Chat<UIMessage>;

  /** The public configuration, when the host passed one. */
  readonly config: AssistantPublicConfig | undefined;

  /** The host's dictation adapters, when it has any; `useDictation` picks by the server's rules. */
  readonly dictation: DictationPort | readonly DictationPort[] | undefined;

  /** The page context the current page published. */
  readonly pageContext: PageContextV1 | undefined;

  /** Publishes the page context (and sends it with the next `hello`). */
  readonly setPageContext: (pageContext: PageContextV1 | undefined) => void;
}
