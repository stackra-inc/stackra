/**
 * Stackra file contract:
 * Purpose: `AssistantContextValue`, what `AssistantProvider` shares with the hooks: the client, the public
 *          configuration, the host's dictation port, and the page context with its setter.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 14, 15, 17 and 25).
 */
import type { AssistantClient } from "#client/types/assistant-client.type";
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";
import type { DictationPort } from "#contracts/types/dictation-port.type";

/** The assistant context. */
export interface AssistantContextValue {
  /** The headless client. */
  readonly client: AssistantClient;

  /** The public configuration, when the host passed one. */
  readonly config: AssistantPublicConfig | undefined;

  /** The host's dictation port, when it has one. */
  readonly dictation: DictationPort | undefined;

  /** The page context the current page published. */
  readonly pageContext: PageContextV1 | undefined;

  /** Publishes the page context (and sends it with the next `hello`). */
  readonly setPageContext: (pageContext: PageContextV1 | undefined) => void;
}
