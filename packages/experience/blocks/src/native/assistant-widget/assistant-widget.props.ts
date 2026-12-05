/**
 * Stackra file contract:
 * Purpose: `AssistantWidgetProps`, the props of the native `AssistantWidget` in `assistant-widget.tsx`: what
 *          `AssistantProvider` takes plus the open state, the sheet's detents and the host's verbs.
 * Boundary: types only; the component and the `./native/assistant` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decisions 14, 31 and 32).
 */
import type { AssistantProviderProps } from "@stackra/ai/hooks";

import type { AssistantHost } from "#react/assistant-host/assistant-host.type";

/** Props of the native `AssistantWidget`. */
export type AssistantWidgetProps = Omit<AssistantProviderProps, "children"> & {
  /** True while the sheet is open, for a controlled widget; pair it with `onOpenChange`. */
  readonly isOpen?: boolean | undefined;
  /** True to start open, for an uncontrolled widget. */
  readonly defaultOpen?: boolean | undefined;
  /** Called with the new state each time the sheet opens or closes. */
  readonly onOpenChange?: ((isOpen: boolean) => void) | undefined;
  /** The sheet's resting heights as shares of the screen (`[0.6, 0.92]`); the configuration's apply when absent. */
  readonly detents?: readonly number[] | undefined;
  /** The composer's longest message; the send rule's default when absent. */
  readonly maxLength?: number | undefined;
  /** What the app does for the assistant's blocks: open a path or a record, run an action, start a guide. */
  readonly host?: AssistantHost | undefined;
};
