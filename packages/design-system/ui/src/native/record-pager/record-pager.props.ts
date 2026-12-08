/**
 * Stackra file contract:
 * Purpose: `RecordPagerProps`, the props of the native `RecordPager`: the shared contract and a class name.
 * Boundary: types only.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); STA-3747.
 */
import type { RecordPagerContractProps } from "#contracts/types/record-pager-contract-props.type";

/** Props of the native RecordPager. */
export type RecordPagerProps = RecordPagerContractProps & {
  /** Styles the row (Uniwind classes). */
  readonly className?: string | undefined;
};
