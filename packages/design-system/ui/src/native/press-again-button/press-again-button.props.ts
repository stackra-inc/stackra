/**
 * Stackra file contract:
 * Purpose: `PressAgainButtonProps`, the props of the native `PressAgainButton` in `press-again-button.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3049.
 */
import type { PressAgainButtonContractProps } from "#contracts/types/press-again-button-contract-props.type";
import type { ButtonProps } from "#native/button/button.props";

/**
 * Props of the native PressAgainButton: the shared contract plus the native Button's own props, passed through. The
 * press handler is the confirmation's (`onConfirm`), so the type refuses `onPress`.
 */
export type PressAgainButtonProps = PressAgainButtonContractProps &
  Omit<ButtonProps, keyof PressAgainButtonContractProps | "onPress" | "action">;
