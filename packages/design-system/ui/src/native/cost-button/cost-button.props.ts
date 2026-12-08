/**
 * Stackra file contract:
 * Purpose: `CostButtonProps`, the props of the native `CostButton` in `cost-button.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3049.
 */
import type { CostButtonContractProps } from "#contracts/types/cost-button-contract-props.type";
import type { DistributiveOmit } from "#contracts/types/distributive-omit.type";
import type { ButtonProps } from "#native/button/button.props";

/**
 * Props of the native CostButton: the shared contract (one union per cost) plus the native Button's own props,
 * passed through. The press is the confirmation's, so the type refuses `onPress`. The omission is distributive, as
 * the native Button's own props are a union over HeroUI Native's press feedback.
 */
export type CostButtonProps = CostButtonContractProps &
  DistributiveOmit<
    ButtonProps,
    | keyof CostButtonContractProps
    | "children"
    | "onPress"
    | "action"
    | "undo"
    | "armedLabel"
    | "confirm"
  >;
