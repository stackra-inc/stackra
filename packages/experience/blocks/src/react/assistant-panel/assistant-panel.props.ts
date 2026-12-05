/**
 * Stackra file contract:
 * Purpose: `AssistantPanelProps`, the props of `AssistantPanel` in `assistant-panel.tsx`.
 * Boundary: types only; the component and the `./assistant` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 32).
 */

/** Props of `AssistantPanel`. */
export interface AssistantPanelProps {
  /** True while the panel is open. */
  readonly isOpen: boolean;
  /** Called with the new state when the person closes it (Escape, the close button, a press outside). */
  readonly onOpenChange: (isOpen: boolean) => void;
  /** The panel's id, which the launcher names in `aria-controls`. */
  readonly id?: string | undefined;
  /** The composer's longest message; the send rule's default when absent. */
  readonly maxLength?: number | undefined;
  /** Classes added to the thread. */
  readonly className?: string | undefined;
}
