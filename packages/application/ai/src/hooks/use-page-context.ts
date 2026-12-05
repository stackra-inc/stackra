/**
 * Stackra file contract:
 * Purpose: `usePageContext(context?)`, the page context: a page passes its own (ids only) to publish it for the next
 *          turn; called without one, it returns the context the current page published.
 * Boundary: a React hook with no DOM. Publishing runs in an effect, keyed by the context's JSON, so a page that builds
 *           a fresh but equal object each render publishes once. The context is a pointer: the server re-checks every
 *           id under the caller (ADR 0490 decision 6).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 14 and 17); ADR 0490 (decisions 5 and 6).
 */
import { useEffect } from "react";

import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";
import { useAssistantContext } from "#hooks/use-assistant-context";

/**
 * Publishes `context` (when given) and returns the current page context.
 *
 * @example
 * usePageContext({ v: 1, locale, app: "console", route: "order_detail", params: { orderId } });
 */
export function usePageContext(context?: PageContextV1): PageContextV1 | undefined {
  const { pageContext, setPageContext } = useAssistantContext();
  const key = context === undefined ? undefined : JSON.stringify(context);
  useEffect(() => {
    if (key !== undefined) setPageContext(JSON.parse(key) as PageContextV1);
  }, [key, setPageContext]);
  return pageContext;
}
