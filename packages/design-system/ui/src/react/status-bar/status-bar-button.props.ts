/**
 * Stackra file contract:
 * Purpose: `StatusBarButtonProps`, the props of the web `StatusBar.Button` in `status-bar-button.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3811 (G4).
 */
import type { StatusBarButtonContractProps } from "#contracts/types/status-bar-button-contract-props.type";
import type { ButtonProps } from "#react/button/button.props";

/**
 * Props of the web StatusBar.Button: the shared contract plus the house Button's own props (`onPress`, `href`,
 * `target`, `isDisabled`, `aria-keyshortcuts` and the rest), passed through. The look is the bar's, so the variant, size,
 * shape, width, loading state and icons are refused; so is a key binding, whose hint would crowd the bar.
 */
export type StatusBarButtonProps = StatusBarButtonContractProps &
  Omit<
    ButtonProps,
    | keyof StatusBarButtonContractProps
    | "variant"
    | "shape"
    | "size"
    | "isFullWidth"
    | "isLoading"
    | "startIcon"
    | "endIcon"
    | "shortcut"
    | "shortcutId"
    | "action"
  >;
