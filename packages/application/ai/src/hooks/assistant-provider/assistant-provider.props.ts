/**
 * Stackra file contract:
 * Purpose: `AssistantProviderProps`, what `AssistantProvider` takes: the client, the public configuration, the
 *          host's dictation port, the initial page context, and its children.
 * Boundary: props only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 14, 17 and 25).
 */
import type { ReactNode } from "react";

import type { AssistantClient } from "#client/types/assistant-client.type";
import type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";
import type { DictationPort } from "#contracts/types/dictation-port.type";

/** The provider's props. */
export interface AssistantProviderProps {
  /** The headless client (`createAssistantClient`). */
  readonly client: AssistantClient;

  /** The public configuration from the server, or bundled. */
  readonly config?: AssistantPublicConfig | undefined;

  /**
   * The host's dictation adapters (one, or several to choose from): `useDictation` loads the first the server's
   * rules allow, and only an on-device one for a minor (ADR 0538 decisions 25 and 27).
   */
  readonly dictation?: DictationPort | readonly DictationPort[] | undefined;

  /** The page context to start with. */
  readonly pageContext?: PageContextV1 | undefined;

  /** The part of the app that uses the assistant hooks. */
  readonly children?: ReactNode;
}
