/**
 * Stackra file contract:
 * Purpose: `AssistantWidget` (native), the whole phone assistant in one element: `AssistantProvider` around the
 *          launcher and the form sheet (state line, conversation, composer), configured by the product's public
 *          configuration; the same state and hooks as the web widget.
 * Boundary: composition only. The host builds the headless client (`createAssistantClient` over a socket, SSE or mock
 *           transport) and passes it in; the widget opens nothing on the network itself. The open state may be
 *           controlled (`isOpen` with `onOpenChange`) or not (`defaultOpen`). The host's verbs reach the answer blocks
 *           through `AssistantHostContext`, with the web's navigation and link rules (app paths, and `https:` on
 *           `allowedOrigins`). A launcher of kind `none` is not drawn: the app opens the sheet itself.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 14, 15, 31 and 32); ADR 0302 (decision 3: one API on web and native);
 *                     STA-3327.
 */
import { AssistantProvider } from "@stackra/ai/hooks";
import { useState, type ReactElement } from "react";

import { AssistantWidgetBody } from "#native/assistant-widget/assistant-widget-body";
import type { AssistantWidgetProps } from "#native/assistant-widget/assistant-widget.props";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import type { AssistantHost } from "#react/assistant-host/assistant-host.type";

/** A host that handles no verb: the blocks draw no host control. */
const NO_HOST: AssistantHost = Object.freeze({});

/**
 * The phone assistant.
 *
 * @example
 * <AssistantWidget client={createAssistantClient({ transport })} config={publicConfig} detents={[0.6, 0.92]} />
 */
export function AssistantWidget({
  isOpen: controlled,
  defaultOpen = false,
  onOpenChange,
  detents,
  maxLength,
  host,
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
          detents={detents}
          maxLength={maxLength}
        />
      </AssistantHostContext.Provider>
    </AssistantProvider>
  );
}
