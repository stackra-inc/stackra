/**
 * Stackra file contract:
 * Purpose: `SidePanelStripProps`, the props of `SidePanel.Strip` in `side-panel-strip.tsx`.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12); STA-3811 (the folded strip).
 */
import type { ComponentPropsWithRef } from "react";

/** Props of SidePanel.Strip: a `div`'s props; its name is the SidePanel's `label`, so the type refuses one of its own. */
export type SidePanelStripProps = Omit<ComponentPropsWithRef<"div">, "aria-label">;
