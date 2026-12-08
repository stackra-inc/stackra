/**
 * Stackra file contract:
 * Purpose: `SidePanelStripItemProps`, the props of `SidePanel.StripItem` in `side-panel-strip-item.tsx`.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12); STA-3811 (the folded strip).
 */
import type { IconSlot } from "#contracts/types/icon-slot.type";

/** Props of SidePanel.StripItem: one of the panel's tabs, as its folded strip shows it. */
export interface SidePanelStripItemProps {
  /** The tab's name: the button's spoken name, with its count, and its tooltip. */
  readonly label: string;
  /** The tab's icon: an icon name or any icon element. */
  readonly icon: IconSlot;
  /** A count or short flag on the icon, as the tab carries it; `0` and an empty string draw nothing. */
  readonly badge?: string | number | undefined;
  /** Called on a press, before the panel opens, to show this tab in it. */
  readonly onPress?: (() => void) | undefined;
}
