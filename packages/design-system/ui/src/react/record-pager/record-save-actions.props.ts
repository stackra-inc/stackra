/**
 * Stackra file contract:
 * Purpose: `RecordSaveActionsProps`, the props of the web `RecordSaveActions`: the shared contract and a class name.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); STA-3747.
 */
import type { RecordSaveActionsContractProps } from "#contracts/types/record-save-actions-contract-props.type";

/** Props of the web RecordSaveActions. */
export type RecordSaveActionsProps = RecordSaveActionsContractProps & {
  /** Styles the row of buttons. */
  readonly className?: string | undefined;
};
