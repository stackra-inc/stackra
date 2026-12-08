/**
 * Stackra file contract:
 * Purpose: `RequirementStatusChipProps`, the props of the native `RequirementStatusChip` in `requirement-status-chip.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3735.
 */
import type { RequirementStatusChipContractProps } from "#contracts/types/requirement-status-chip-contract-props.type";
import type { ChipProps } from "#native/chip/chip.props";

/**
 * Props of the native RequirementStatusChip: the shared contract plus the Chip's own props, passed through. The words,
 * tone and icon are the chip's, so `children`, `tone`, `startIcon` and `endIcon` are refused.
 */
export type RequirementStatusChipProps = RequirementStatusChipContractProps &
  Omit<
    ChipProps,
    keyof RequirementStatusChipContractProps | "children" | "tone" | "startIcon" | "endIcon"
  >;
