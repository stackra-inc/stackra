/**
 * Stackra file contract:
 * Purpose: `AssistantPanel`, the assistant's side panel: `@stackra/ui`'s `Drawer` at the configured side (the inline
 *          end by default), titled with the assistant's mark and name, holding the state line, the conversation and
 *          the composer.
 * Boundary: a block under `AssistantProvider`; the open state is the caller's (the widget's). The drawer is a React Aria
 *           dialog: it moves focus in when it opens, keeps it inside, closes on Escape and gives focus back to what
 *           opened it (WCAG 2.2 SC 2.1.2, 2.4.3). `start` and `end` are logical, so the panel opens at the reading end
 *           in Arabic.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 31, 32 and 44); ADR 0490 (decision 13); WCAG 2.2 SC 2.1.2, 2.4.3.
 */
import { AssistantContext } from "@stackra/ai/hooks";
import { Drawer, AssistantMark } from "@stackra/ui/react";
import { useContext, type ReactElement } from "react";

import { AssistantComposer } from "#react/assistant-composer/assistant-composer";
import type { AssistantPanelProps } from "#react/assistant-panel/assistant-panel.props";
import { AssistantStatus } from "#react/assistant-status/assistant-status";
import { AssistantThread } from "#react/assistant-thread/assistant-thread";
import { useAssistantIdentity } from "#react/hooks/use-assistant-identity";

/** The assistant's side panel. */
export function AssistantPanel({
  isOpen,
  onOpenChange,
  id,
  maxLength,
  className,
}: AssistantPanelProps): ReactElement {
  const { name } = useAssistantIdentity();
  const side = useContext(AssistantContext)?.config?.placement.panel.side ?? "end";
  return (
    <Drawer
      placement={side}
      size="sm"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      {...(id === undefined ? {} : { id })}
    >
      <Drawer.Header>
        <Drawer.Title>
          <span className="inline-flex items-center gap-2" data-slot="assistant-panel-title">
            <AssistantMark size="md" />
            {name}
          </span>
        </Drawer.Title>
      </Drawer.Header>
      <Drawer.Body>
        <div data-slot="assistant-panel" className="grid min-h-0 content-start gap-3">
          <AssistantStatus />
          <AssistantThread className={className} />
        </div>
      </Drawer.Body>
      <Drawer.Footer>
        <AssistantComposer maxLength={maxLength} />
      </Drawer.Footer>
    </Drawer>
  );
}
