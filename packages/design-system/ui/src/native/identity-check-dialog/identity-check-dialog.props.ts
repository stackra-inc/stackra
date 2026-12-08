/**
 * Stackra file contract:
 * Purpose: `IdentityCheckDialogProps`, the native IdentityCheckDialog's props: the shared contract.
 * Boundary: types only.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (rules 10 and 12); STA-3799.
 */
import type { IdentityCheckDialogContractProps } from "#contracts/types/identity-check-dialog-contract-props.type";

/** Props of the native `IdentityCheckDialog`. */
export type IdentityCheckDialogProps = IdentityCheckDialogContractProps;
