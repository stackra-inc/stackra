/**
 * Stackra file contract:
 * Purpose: `AssistantProvider`, the React context component of the assistant kit: it shares the client, one `useChat`
 *          store (a `Chat` over `toChatTransport`), the public configuration, the dictation port and the current page
 *          context with the hooks, and passes each page context change to the client for the next `hello`. Chunks
 *          that arrive with no request open (a decision's continuation, a replay) are resumed into the store; a thread
 *          reset clears its messages.
 * Boundary: React only, no DOM and no markup of its own, so web and React Native share it (ADR 0538 decision 14).
 *           It never opens or closes the client: the host owns the client's life, and closes it when it unmounts the
 *           assistant.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 14, 15 and 17).
 */
import { Chat } from "@ai-sdk/react";
import type { UIMessage } from "ai";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { toChatTransport } from "#client/functions/to-chat-transport.function";
import { AssistantContext } from "#hooks/assistant-provider/assistant-context";
import type { AssistantProviderProps } from "#hooks/assistant-provider/assistant-provider.props";
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";

/**
 * Shares the assistant with the hooks below it.
 *
 * @example
 * <AssistantProvider client={client} config={publicConfig}><App /></AssistantProvider>
 */
export function AssistantProvider({
  client,
  config,
  dictation,
  pageContext: initial,
  children,
}: AssistantProviderProps): ReactElement {
  const [pageContext, setState] = useState<PageContextV1 | undefined>(initial);
  const setPageContext = useCallback(
    (next: PageContextV1 | undefined) => {
      setState(next);
      client.setPageContext(next);
    },
    [client],
  );
  const transport = useMemo(() => toChatTransport(client), [client]);
  const chat = useMemo(() => new Chat<UIMessage>({ transport }), [transport]);
  useEffect(() => {
    const offOrphan = transport.onOrphan(() => void chat.resumeStream());
    const offReset = client.onReset(() => {
      chat.messages = [];
    });
    return () => {
      offOrphan();
      offReset();
    };
  }, [chat, client, transport]);
  const value = useMemo(
    () => ({ client, chat, config, dictation, pageContext, setPageContext }),
    [client, chat, config, dictation, pageContext, setPageContext],
  );
  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}
