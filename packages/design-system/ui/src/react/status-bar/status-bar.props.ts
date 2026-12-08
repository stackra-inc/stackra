/**
 * Stackra file contract:
 * Purpose: `StatusBarProps`, the props of the web `StatusBar` in `status-bar.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); ADR 0317;
 *          STA-3811 (G4).
 */
import type { ComponentPropsWithRef } from "react";

import type { StatusBarContractProps } from "#contracts/types/status-bar-contract-props.type";

/**
 * Props of the web StatusBar: the shared contract plus the `footer` element's own props, passed through. The items come
 * through `startContent` and `endContent`, so `children` is refused, and `label` names the landmark, so `aria-label` is
 * too.
 */
export type StatusBarProps = StatusBarContractProps &
  Omit<ComponentPropsWithRef<"footer">, keyof StatusBarContractProps | "aria-label" | "children">;
