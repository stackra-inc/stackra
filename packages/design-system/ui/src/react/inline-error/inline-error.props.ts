/**
 * Stackra file contract:
 * Purpose: `InlineErrorProps`, the props of the web `InlineError` in `inline-error.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3746.
 */
import type { InlineErrorContractProps } from "#contracts/types/inline-error-contract-props.type";
import type { AlertProps } from "#react/alert/alert.props";

/**
 * Props of the web InlineError: the shared contract plus the web Alert's own props, passed through (`className`,
 * `icon`, `data-*`). It is always the danger tone and its one action is the next step, so the type refuses `tone` and
 * `actions`.
 */
export type InlineErrorProps = InlineErrorContractProps &
  Omit<AlertProps, keyof InlineErrorContractProps | "tone" | "actions">;
