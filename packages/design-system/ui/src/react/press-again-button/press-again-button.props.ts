/**
 * Stackra file contract:
 * Purpose: `PressAgainButtonProps`, the props of the web `PressAgainButton` in `press-again-button.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3049.
 */
import type { PressAgainButtonContractProps } from "#contracts/types/press-again-button-contract-props.type";
import type { ButtonProps } from "#react/button/button.props";

/**
 * Props of the web PressAgainButton: the shared contract plus the web Button's own props, passed through. The press
 * handler is the confirmation's (`onConfirm`), and a link cannot ask twice, so the type refuses `onPress`, `href` and
 * `target`.
 */
export type PressAgainButtonProps = PressAgainButtonContractProps &
  Omit<ButtonProps, keyof PressAgainButtonContractProps | "onPress" | "action" | "href" | "target">;
