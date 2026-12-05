/**
 * Stackra file contract:
 * Purpose: `AssistantWidgetBodyProps`, the props of the native `AssistantWidgetBody` in `assistant-widget-body.tsx`.
 * Boundary: types only; internal to the native widget.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 32).
 */

/** Props of the native `AssistantWidgetBody`. */
export interface AssistantWidgetBodyProps {
  /** True while the sheet is open. */
  readonly isOpen: boolean;
  /** Opens or closes the sheet. */
  readonly setOpen: (next: boolean) => void;
  /** The sheet's detents, or `undefined` for the configuration's. */
  readonly detents: readonly number[] | undefined;
  /** The composer's longest message. */
  readonly maxLength: number | undefined;
}
