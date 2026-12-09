/**
 * Stackra file contract:
 * Purpose: `AssistantProvider`, the AI module's side of ADR 0507: it fills @stackra/ui's `AssistantContext` with the slot (settings,
 *          client, screen, actions, panel), so every assistant part in the tree works, and draws the Ask AI panel once. A product's own
 *          `mark` and `text` go to @stackra/ui's `AssistantIdentityProvider`, so it is set once with the slot.
 * Boundary: web; the dependency runs one way (this package uses @stackra/ui, never the reverse). Without it, no assistant part
 *           draws: the module is not installed.
 * Runtime: browser
 * Governing contract: ADR 0507 (decision 3: the slot is filled by @stackra/ai/react); ADR 0504.
 */
import { AssistantContext, AssistantIdentityProvider, AssistantPanel } from "@stackra/ui/react";
import type { ReactElement } from "react";

import type { AssistantProviderProps } from "#react/assistant/assistant-provider.props";
import { useAssistantSlot } from "#react/assistant/use-assistant-slot";

/**
 * The assistant for a screen.
 *
 * @example
 * <AssistantProvider client={assistantClient} settings={workspace.assistant} screen="orders" screenLabel="Orders">
 *   <OrdersScreen />
 * </AssistantProvider>
 */
export function AssistantProvider({
  children,
  hasPanel = true,
  mark,
  text,
  ...options
}: AssistantProviderProps): ReactElement {
  const slot = useAssistantSlot(options);
  return (
    <AssistantIdentityProvider mark={mark} text={text}>
      <AssistantContext.Provider value={slot}>
        {children}
        {hasPanel ? <AssistantPanel /> : null}
      </AssistantContext.Provider>
    </AssistantIdentityProvider>
  );
}
