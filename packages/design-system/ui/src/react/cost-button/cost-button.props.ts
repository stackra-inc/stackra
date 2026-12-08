/**
 * Stackra file contract:
 * Purpose: `CostButtonProps`, the props of the web `CostButton` in `cost-button.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3049.
 */
import type { CostButtonContractProps } from "#contracts/types/cost-button-contract-props.type";
import type { ButtonProps } from "#react/button/button.props";

/**
 * Props of the web CostButton: the shared contract (one union per cost) plus the web Button's own props, passed
 * through. The press is the confirmation's and a link cannot confirm, so the type refuses `onPress`, `href` and
 * `target`.
 */
export type CostButtonProps = CostButtonContractProps &
  Omit<
    ButtonProps,
    | keyof CostButtonContractProps
    | "children"
    | "onPress"
    | "action"
    | "href"
    | "target"
    | "undo"
    | "armedLabel"
    | "confirm"
  >;
