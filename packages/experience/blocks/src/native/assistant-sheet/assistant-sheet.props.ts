/**
 * Stackra file contract:
 * Purpose: `AssistantSheetProps`, the props of the native `AssistantSheet` in `assistant-sheet.tsx`.
 * Boundary: types only; the component and the `./native/assistant` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decisions 31 and 32).
 */

/** Props of the native `AssistantSheet`. */
export interface AssistantSheetProps {
  /** True while the sheet is open. */
  readonly isOpen: boolean;
  /** Called with the new state when the sheet opens or closes (a swipe away, the close button). */
  readonly onOpenChange: (isOpen: boolean) => void;
  /**
   * The resting heights, as shares of the screen between 0 and 1, smallest first; the full height is always the last
   * stop. Left out, the configuration's `placement.native.detents` apply.
   */
  readonly detents?: readonly number[] | undefined;
  /** The composer's longest message. */
  readonly maxLength?: number | undefined;
}
