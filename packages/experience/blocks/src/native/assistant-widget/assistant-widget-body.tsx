/**
 * Stackra file contract:
 * Purpose: `AssistantWidgetBody` (native), the phone widget inside its provider: the launcher, shaped and placed by the
 *          configuration and naming the decisions that wait, and the form sheet it opens.
 * Boundary: internal to the native `AssistantWidget`; it reads the provider (`useDecisions`, the configuration), so it
 *           sits below `AssistantProvider`. A launcher of kind `none` is not drawn; `pill` is extended with the name,
 *           `fab` and `icon` show the mark alone.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 23, 31 and 32); STA-3327.
 */
import { AssistantContext, useDecisions } from "@stackra/ai/hooks";
import { useContext, type ReactElement } from "react";

import { AssistantLauncher } from "#native/assistant-launcher/assistant-launcher";
import { AssistantSheet } from "#native/assistant-sheet/assistant-sheet";
import type { AssistantWidgetBodyProps } from "#native/assistant-widget/assistant-widget-body.props";

/** The launcher and the sheet, below the provider. */
export function AssistantWidgetBody({
  isOpen,
  setOpen,
  detents,
  maxLength,
}: AssistantWidgetBodyProps): ReactElement {
  const { decisions } = useDecisions();
  const launcher = useContext(AssistantContext)?.config?.placement.launcher;
  const kind = launcher?.kind ?? "pill";
  return (
    <>
      {kind === "none" ? null : (
        <AssistantLauncher
          onPress={() => setOpen(!isOpen)}
          pending={launcher?.showPending === false ? 0 : decisions.length}
          kind={kind === "pill" ? "pill" : "icon"}
          placement={launcher?.position === "start-bottom" ? "bottom-start" : "bottom-end"}
        />
      )}
      <AssistantSheet
        isOpen={isOpen}
        onOpenChange={setOpen}
        detents={detents}
        maxLength={maxLength}
      />
    </>
  );
}
