/**
 * Stackra file contract:
 * Purpose: `RequirementStepsDrawerProps`, the props of the native `RequirementStepsDrawer` in `requirement-steps-drawer.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3735.
 */
import type { RequirementStepsDrawerContractProps } from "#contracts/types/requirement-steps-drawer-contract-props.type";
import type { SheetProps } from "#native/sheet/sheet.props";

/**
 * Props of the native RequirementStepsDrawer: the shared contract plus the Sheet's look (`snapPoints`, `backdrop`).
 * The sheet opens from `item`, so the open state, the trigger and the children are its own.
 */
export type RequirementStepsDrawerProps = RequirementStepsDrawerContractProps &
  Partial<Pick<SheetProps, "snapPoints" | "backdrop">>;
