/**
 * Stackra file contract:
 * Purpose: `InlineConfirmProps`, the props of the web `InlineConfirm` in `inline-confirm.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3049.
 */
import type { InlineConfirmContractProps } from "#contracts/types/inline-confirm-contract-props.type";

/** Props of the web InlineConfirm: the shared contract and a class for the question's panel. */
export type InlineConfirmProps = InlineConfirmContractProps & {
  /** Classes for the panel that holds the question, merged after its own. */
  readonly className?: string | undefined;
};
