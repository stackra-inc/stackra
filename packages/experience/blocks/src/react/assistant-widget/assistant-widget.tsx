/**
 * Stackra file contract:
 * Purpose: `AssistantWidget`, the whole web assistant in one element: `AssistantProvider` around the launcher and the
 *          side panel (state line, conversation, composer), configured by the product's public configuration.
 * Boundary: composition only. The host builds the headless client (`createAssistantClient` over a socket, SSE or mock
 *           transport) and passes it in; the widget opens nothing on the network itself. The open state may be
 *           controlled (`isOpen` with `onOpenChange`) or not (`defaultOpen`). The parts are exported too, for a host
 *           that lays them out itself under its own `AssistantProvider`. The host's verbs reach the answer blocks
 *           through `AssistantHostContext`.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 14, 15, 31 and 32); ADR 0504 (decisions 2 to 7).
 */
import { AssistantProvider } from "@stackra/ai/hooks";
import { useState, type ReactElement } from "react";

import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { AssistantWidgetBody } from "#react/assistant-widget/assistant-widget-body";
import type { AssistantHost } from "#react/assistant-host/assistant-host.type";
import type { AssistantWidgetProps } from "#react/assistant-widget/assistant-widget.props";

/** A host that handles no verb: the blocks draw no host control. */
const NO_HOST: AssistantHost = Object.freeze({});

/**
 * The web assistant.
 *
 * @example
 * <AssistantWidget client={createAssistantClient({ transport })} config={publicConfig} pageContext={context} />
 */
export function AssistantWidget({
  isOpen: controlled,
  defaultOpen = false,
  onOpenChange,
  maxLength,
  host,
  className,
  ...provider
}: AssistantWidgetProps): ReactElement {
  const [own, setOwn] = useState(defaultOpen);
  const isOpen = controlled ?? own;
  const setOpen = (next: boolean) => {
    if (controlled === undefined) setOwn(next);
    onOpenChange?.(next);
  };
  return (
    <AssistantProvider {...provider}>
      <AssistantHostContext.Provider value={host ?? NO_HOST}>
        <AssistantWidgetBody
          isOpen={isOpen}
          setOpen={setOpen}
          maxLength={maxLength}
          className={className}
        />
      </AssistantHostContext.Provider>
    </AssistantProvider>
  );
}
