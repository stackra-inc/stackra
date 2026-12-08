/**
 * Stackra file contract:
 * Purpose: `TabHostsApi`, what `TabHosts` shares with the strips under it: the hosts, the move callback, and the tab a
 *          drag carries right now with the host it comes from, so another host's strip can take it.
 * Boundary: types only; read through `TabHostsContext`.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3811.
 */
import type { TabHost } from "#contracts/types/tab-host.type";
import type { TabMove } from "#contracts/types/tab-move.type";

/** The tab hosts as a strip reads them. */
export interface TabHostsApi {
  /** Every host, in menu order. */
  readonly hosts: readonly TabHost[];
  /** Reports a tab moving to another host. */
  readonly onMove: (move: TabMove) => void;
  /** The tab a drag from one of the strips carries and the host it comes from, while one runs; null otherwise. */
  readonly dragging: () => { readonly tabId: string; readonly host: string } | null;
  /** Notes the tab a drag starts to carry, or null once the drag ends. */
  readonly setDragging: (drag: ReturnType<TabHostsApi["dragging"]>) => void;
}
