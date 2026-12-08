/**
 * Stackra file contract:
 * Purpose: `RequirementStepsDrawerProps`, the props of the web `RequirementStepsDrawer` in `requirement-steps-drawer.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3735.
 */
import type { RequirementStepsDrawerContractProps } from "#contracts/types/requirement-steps-drawer-contract-props.type";
import type { DrawerProps } from "#react/drawer/drawer.props";

/**
 * Props of the web RequirementStepsDrawer: the shared contract plus the Drawer's look (`width`, the deprecated `size`,
 * `placement`, `inset`). The drawer opens from `item`, so the open state, the trigger and the children are its own.
 */
export type RequirementStepsDrawerProps = RequirementStepsDrawerContractProps &
  Partial<Pick<DrawerProps, "width" | "size" | "placement" | "inset">>;
