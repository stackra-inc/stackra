/**
 * Stackra file contract:
 * Purpose: `AssistantWidgetBodyProps`, the props of the widget's inner part in `assistant-widget-body.tsx`.
 * Boundary: types only; internal to the widget.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 32).
 */

/** Props of `AssistantWidgetBody`. */
export interface AssistantWidgetBodyProps {
  /** True while the panel is open. */
  readonly isOpen: boolean;
  /** Opens or closes the panel. */
  readonly setOpen: (isOpen: boolean) => void;
  /** The composer's longest message. */
  readonly maxLength?: number | undefined;
  /** Classes added to the launcher. */
  readonly className?: string | undefined;
}
