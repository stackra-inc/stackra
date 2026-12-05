/**
 * Stackra file contract:
 * Purpose: `AssistantProvider`, the React context component of the assistant kit: it shares the client, the public
 *          configuration, the dictation port and the current page context with the hooks, and passes each page
 *          context change to the client for the next `hello`.
 * Boundary: React only, no DOM and no markup of its own, so web and React Native share it (ADR 0538 decision 14).
 *           It never opens or closes the client: the host owns the client's life.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 14, 15 and 17).
 */
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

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
  const value = useMemo(
    () => ({ client, config, dictation, pageContext, setPageContext }),
    [client, config, dictation, pageContext, setPageContext],
  );
  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}
