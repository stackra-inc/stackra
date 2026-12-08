/**
 * Stackra file contract:
 * Purpose: the props of `TabHosts`, the group of places tabs can move between (a workbench, a side panel, a dock):
 *          every host's identity, and what a move does.
 * Boundary: types only. The app owns which tabs each host holds; `TabHosts` only names the hosts and reports moves.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3811.
 */
import type { ReactNode } from "react";

import type { TabHost } from "#contracts/types/tab-host.type";
import type { TabMove } from "#contracts/types/tab-move.type";

/**
 * Props of the tab hosts: the strips under it that name a `host` let their tabs move to the other hosts, by a drag onto
 * another host's strip or with a tab's "Move to" menu.
 */
export interface TabHostsContractProps {
  /** Every host tabs can live in, in the order a tab's "Move to" menu lists them. */
  readonly hosts: readonly TabHost[];
  /**
   * Called when a tab moves to another host. The app moves it in its own state (`moveTab`, from `.`, does it for a
   * record of each host's tab ids), selects it there, and picks the selection of the host it left.
   */
  readonly onMove: (move: TabMove) => void;
  /** The layout that holds the hosts' strips. */
  readonly children?: ReactNode;
}
