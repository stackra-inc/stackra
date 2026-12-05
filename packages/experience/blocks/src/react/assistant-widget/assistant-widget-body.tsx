/**
 * Stackra file contract:
 * Purpose: `AssistantWidgetBody`, the widget inside its provider: the launcher, shaped and placed by the configuration
 *          and showing the decisions that wait, and the panel it opens.
 * Boundary: internal to `AssistantWidget`; it reads the provider (`useDecisions`, the configuration), so it sits below
 *           `AssistantProvider`. A launcher of kind `none` is not drawn: the host opens the panel itself.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 23, 31 and 32).
 */
import { AssistantContext, useDecisions } from "@stackra/ai/hooks";
import { useContext, useId, type ReactElement } from "react";

import { AssistantLauncher } from "#react/assistant-launcher/assistant-launcher";
import { AssistantPanel } from "#react/assistant-panel/assistant-panel";
import type { AssistantWidgetBodyProps } from "#react/assistant-widget/assistant-widget-body.props";

/** The launcher and the panel. */
export function AssistantWidgetBody({
  isOpen,
  setOpen,
  maxLength,
  className,
}: AssistantWidgetBodyProps): ReactElement {
  const panelId = useId();
  const { decisions } = useDecisions();
  const launcher = useContext(AssistantContext)?.config?.placement.launcher;
  const kind = launcher?.kind ?? "pill";
  return (
    <>
      {kind === "none" ? null : (
        <AssistantLauncher
          isOpen={isOpen}
          onPress={() => setOpen(!isOpen)}
          pending={launcher?.showPending === false ? 0 : decisions.length}
          controls={isOpen ? panelId : undefined}
          kind={kind}
          position={launcher?.position}
          className={className}
        />
      )}
      <AssistantPanel id={panelId} isOpen={isOpen} onOpenChange={setOpen} maxLength={maxLength} />
    </>
  );
}
