/**
 * Stackra file contract:
 * Purpose: `StatusBarItemProps`, the props of the web `StatusBar.Item` in `status-bar-item.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3811 (G4).
 */
import type { ComponentPropsWithRef } from "react";

import type { StatusBarItemContractProps } from "#contracts/types/status-bar-item-contract-props.type";

/** Props of the web StatusBar.Item: the shared contract plus the attributes of its `span`, passed through. */
export type StatusBarItemProps = StatusBarItemContractProps &
  Omit<ComponentPropsWithRef<"span">, keyof StatusBarItemContractProps>;
