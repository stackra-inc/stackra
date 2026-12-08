/**
 * Stackra file contract:
 * Purpose: `InlineErrorProps`, the props of the native `InlineError` in `inline-error.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3746.
 */
import type { DistributiveOmit } from "#contracts/types/distributive-omit.type";
import type { InlineErrorContractProps } from "#contracts/types/inline-error-contract-props.type";
import type { AlertProps } from "#native/alert/alert.props";

/**
 * Props of the native InlineError: the shared contract plus the native Alert's own props, passed through
 * (`className`, `icon`). It is always the danger tone and its one action is the next step, so the type refuses `tone`
 * and `actions`. The omission is distributive, as the Alert's props are a union.
 */
export type InlineErrorProps = InlineErrorContractProps &
  DistributiveOmit<AlertProps, keyof InlineErrorContractProps | "tone" | "actions">;
