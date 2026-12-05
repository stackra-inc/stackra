/**
 * Stackra file contract:
 * Purpose: `useAssistantContext()`, the assistant context for the kit's own hooks.
 * Boundary: a React hook; throws outside `AssistantProvider`, so a hook never runs on a missing client.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 14).
 */
import { useContext } from "react";

import { AssistantContext } from "#hooks/assistant-provider/assistant-context";
import type { AssistantContextValue } from "#hooks/assistant-provider/assistant-context-value.type";

/**
 * The assistant context.
 *
 * @throws Error when called outside `AssistantProvider`.
 */
export function useAssistantContext(): AssistantContextValue {
  const value = useContext(AssistantContext);
  if (value === null) throw new Error("useAssistant*: wrap the tree in <AssistantProvider>");
  return value;
}
