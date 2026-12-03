/**
 * Stackra file contract:
 * Purpose: `KpiGroupContractProps`, the props of every runtime's `KpiGroup`: a band of KPIs. On web it is one row with
 *          dividers when its tiles fit at their minimum widths, and wraps onto further rows when they do not; on
 *          native it is two to a row and wraps. No figure is cut, split or scrolled out of view.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); ADR 0307 (decision 18: the Band place, as
 *                     amended on 2026-12-03, STA-3119); STA-1371; STA-3065.
 */
import type { ReactNode } from "react";

/** Props shared by the web and native `KpiGroup`. */
export interface KpiGroupContractProps {
  /** The KPIs, usually `Stat`s (a group draws one shared surface, so its members need none of their own). */
  readonly children: ReactNode;
  /** The band's accessible name, such as "This month at a glance". */
  readonly label: string;
}
