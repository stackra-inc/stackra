/**
 * Stackra file contract:
 * Purpose: `AssistantWidgetProps`, the props of `AssistantWidget` in `assistant-widget.tsx`: what `AssistantProvider`
 *          takes (the headless client, the public configuration, the dictation port, the page context) plus the open
 *          state, controlled or not, and the host's verbs.
 * Boundary: types only; the component and the `./assistant` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decisions 14, 31 and 32).
 */
import type { AssistantProviderProps } from "@stackra/ai/hooks";

import type { AssistantHost } from "#react/assistant-host/assistant-host.type";

/** Props of `AssistantWidget`. */
export type AssistantWidgetProps = Omit<AssistantProviderProps, "children"> & {
  /** True while the panel is open, for a controlled widget; pair it with `onOpenChange`. */
  readonly isOpen?: boolean | undefined;
  /** True to start open, for an uncontrolled widget. */
  readonly defaultOpen?: boolean | undefined;
  /** Called with the new state each time the panel opens or closes. */
  readonly onOpenChange?: ((isOpen: boolean) => void) | undefined;
  /** The composer's longest message; the send rule's default when absent. */
  readonly maxLength?: number | undefined;
  /** What the page does for the assistant's blocks: open a record or a route, run an action, start a guide. */
  readonly host?: AssistantHost | undefined;
  /** Classes added to the launcher. */
  readonly className?: string | undefined;
};
