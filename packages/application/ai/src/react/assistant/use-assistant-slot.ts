/**
 * Stackra file contract:
 * Purpose: `useAssistantSlot`, the `AssistantSlot` the AI module puts in @stackra/ui's `AssistantContext`: the on/off answer from the
 *          workspace's settings, the client's runner with the screen and page context added, the contributed actions, and
 *          the Ask AI panel's state.
 * Boundary: React state only, no DOM, so a native host can build the slot too and put it in @stackra/ui/native's
 *           `AssistantContext`.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (decisions 3 and 5); ADR 0490 (page context).
 */
import type { AssistantSlot } from "@stackra/ui/contracts";
import { useMemo, useState } from "react";

import { resolveAssistantEnabled } from "#react/assistant/resolve-assistant-enabled.function";
import type { AssistantProviderProps } from "#react/assistant/assistant-provider.props";

/** On everywhere: the default once the AI module is installed. */
const ON = { isEnabled: true } as const;

/**
 * The slot for a screen.
 *
 * @example
 * const slot = useAssistantSlot({ client, settings, screen: "orders", screenLabel: "Orders" });
 */
export function useAssistantSlot({
  client,
  settings = ON,
  screen,
  screenLabel,
  page,
  actions,
}: Omit<AssistantProviderProps, "children" | "hasPanel">): AssistantSlot {
  const [panel, setPanel] = useState<{
    readonly isOpen: boolean;
    readonly question?: string | undefined;
  }>({
    isOpen: false,
  });
  return useMemo<AssistantSlot>(
    () => ({
      isEnabled: (scope) => resolveAssistantEnabled(settings, scope.screen ?? screen, scope.field),
      run: (task, input, signal) => client.run(task, input, signal, { screen, page }),
      actions,
      screenLabel,
      panel: {
        isOpen: panel.isOpen,
        question: panel.question,
        open: (question) => setPanel({ isOpen: true, question }),
        close: () => setPanel({ isOpen: false }),
      },
    }),
    [client, settings, screen, screenLabel, page, actions, panel],
  );
}
