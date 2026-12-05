/**
 * Stackra file contract:
 * Purpose: `ScopeLineProps`, the props of the web `ScopeLine` in `scope-line.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 44).
 */
import type { ScopeLineContractProps } from "#contracts/types/scope-line-contract-props.type";

/** Props of the web ScopeLine: the shared contract plus a class for its root. */
export type ScopeLineProps = ScopeLineContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};
