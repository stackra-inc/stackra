/**
 * Stackra file contract:
 * Purpose: `RecordPagerProps`, the props of the web `RecordPager`: the shared contract and a class name.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); STA-3747.
 */
import type { RecordPagerContractProps } from "#contracts/types/record-pager-contract-props.type";

/** Props of the web RecordPager. */
export type RecordPagerProps = RecordPagerContractProps & {
  /** Styles the group (a floating header puts it on a chip). */
  readonly className?: string | undefined;
};
