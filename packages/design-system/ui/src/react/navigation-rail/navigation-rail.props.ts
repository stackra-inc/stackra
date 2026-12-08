/**
 * Stackra file contract:
 * Purpose: `NavigationRailProps`, the props of the web `NavigationRail` in `navigation-rail.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0317; STA-3811.
 */
import type { ComponentPropsWithRef } from "react";

import type { NavigationRailContractProps } from "#contracts/types/navigation-rail-contract-props.type";

/**
 * Props of the web NavigationRail: the shared contract plus the `nav`'s own props, passed through. The `nav`'s
 * `aria-label` is the contract's `label`, so the type refuses it.
 */
export type NavigationRailProps = NavigationRailContractProps &
  Omit<ComponentPropsWithRef<"nav">, keyof NavigationRailContractProps | "children" | "aria-label">;
