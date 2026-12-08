/**
 * Stackra file contract:
 * Purpose: `BottomDockProps`, the props of the web `BottomDock` in `bottom-dock.tsx`: the contract and the root
 *          section's own props.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3811.
 */
import type { ComponentPropsWithoutRef } from "react";

import type { BottomDockContractProps } from "#contracts/types/bottom-dock-contract-props.type";

/**
 * Props of the web BottomDock: the contract and the root `section`'s own props, passed through. The tabs come from
 * `tabs` and the panels from `renderPanel`, never from children.
 */
export type BottomDockProps = BottomDockContractProps &
  Omit<ComponentPropsWithoutRef<"section">, keyof BottomDockContractProps | "children">;
