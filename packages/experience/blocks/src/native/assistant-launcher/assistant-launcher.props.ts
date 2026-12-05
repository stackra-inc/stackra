/**
 * Stackra file contract:
 * Purpose: `AssistantLauncherProps`, the props of the native `AssistantLauncher` in `assistant-launcher.tsx`.
 * Boundary: types only; the component and the `./native/assistant` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decisions 31 and 32).
 */

/** Props of the native `AssistantLauncher`. */
export interface AssistantLauncherProps {
  /** Opens the assistant's sheet. */
  readonly onPress: () => void;
  /** How many decisions wait; said in the button's name and shown as the extended label's count. */
  readonly pending?: number | undefined;
  /** `pill` shows the name beside the mark; `icon` shows the mark alone. */
  readonly kind?: "pill" | "icon" | undefined;
  /** Where the floating button sits; `inline` leaves it in the layout. */
  readonly placement?: "bottom-end" | "bottom-start" | "inline" | undefined;
}
