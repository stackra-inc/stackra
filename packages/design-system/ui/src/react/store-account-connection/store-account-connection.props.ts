/**
 * Stackra file contract:
 * Purpose: `StoreAccountConnectionProps`, the props of the web `StoreAccountConnection` in
 *          `store-account-connection.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3666.
 */
import type { StoreAccountConnectionContractProps } from "#contracts/types/store-account-connection-contract-props.type";
import type { CardProps } from "#react/card/card.props";

/**
 * Props of the web StoreAccountConnection: the shared contract plus the Card's own props, passed through. The body is
 * the component's, so `children` is refused.
 */
export type StoreAccountConnectionProps = StoreAccountConnectionContractProps &
  Omit<CardProps, keyof StoreAccountConnectionContractProps | "children">;
