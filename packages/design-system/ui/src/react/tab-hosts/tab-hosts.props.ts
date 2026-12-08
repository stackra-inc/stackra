/**
 * Stackra file contract:
 * Purpose: `TabHostsProps`, the props of the web `TabHosts` in `tab-hosts.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here. `TabHosts` draws no element of its
 *           own, so it takes the contract alone.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3811.
 */
import type { TabHostsContractProps } from "#contracts/types/tab-hosts-contract-props.type";

/** Props of the web TabHosts: the shared contract. */
export type TabHostsProps = TabHostsContractProps;
