/**
 * Stackra file contract:
 * Purpose: the props of the `StatusBar`: the 26 px bar along the bottom of a desktop app's frame, a named landmark that
 *          holds a start group and an end group of 22 px items, each plain text (`StatusBar.Item`) or a button that
 *          opens what it reports (`StatusBar.Button`): a problems count, the money line, the environment, a sync state.
 * Boundary: types only. The two groups are the shell's own `startContent` and `endContent` slots and the name is the
 *           shell's `label` (ADR 0317), so the bar imports no other shell piece and the app owns every item. Web only:
 *           a phone has no status bar, so there the same facts sit where they belong (a count in the header, a sync
 *           state in a banner or a toast, the full list on its own page or sheet).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0317 (the shell's slots and landmarks); STA-3811 (G4, the status bar);
 *          WCAG 2.2 SC 1.3.1.
 */
import type { LandmarkContractProps } from "#contracts/types/landmark-contract-props.type";
import type { ShellSlotsContractProps } from "#contracts/types/shell-slots-contract-props.type";

/**
 * Props of the `StatusBar`. `label` names the landmark ("Status" by default); `startContent` holds the items at the
 * logical start and `endContent` those at the logical end, so right-to-left swaps the two groups. The bar never wraps:
 * on a narrow window the items' words truncate.
 */
export interface StatusBarContractProps extends LandmarkContractProps, ShellSlotsContractProps {}
