/**
 * Stackra file contract:
 * Purpose: `RecordSaveActionsProps`, the props of the native `RecordSaveActions`: the shared contract and a class name.
 * Boundary: types only.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); STA-3747.
 */
import type { RecordSaveActionsContractProps } from "#contracts/types/record-save-actions-contract-props.type";

/** Props of the native RecordSaveActions. */
export type RecordSaveActionsProps = RecordSaveActionsContractProps & {
  /** Styles the row of buttons (Uniwind classes). */
  readonly className?: string | undefined;
};
