/**
 * Stackra file contract:
 * Purpose: `AdaptiveAsidesInput`, what `adaptiveAsidesOf` needs to decide which aside gives way: the window's width,
 *          the width step of the drawer on top of the main area, and for each aside what the person chose (open or
 *          folded), whether they pinned it open, and its width.
 * Boundary: types only. Every aside field is optional, with the shell's own sizes and "open, not pinned" as defaults.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0317; STA-3811 (the adaptive asides).
 */
import type { RouteDrawerSize } from "#contracts/enums/route-drawer-size.enum";

/** The window, the drawer and the person's choices that `adaptiveAsidesOf` lays out. */
export interface AdaptiveAsidesInput {
  /** The window's width in CSS pixels. */
  readonly windowWidth: number;
  /** The width step of the drawer open over the main area; left out while no drawer is open. */
  readonly drawer?: RouteDrawerSize | undefined;
  /** False when the person folded the side panel to the rail themselves. Defaults to true. */
  readonly isSidePanelOpen?: boolean | undefined;
  /** True when the person pinned the side panel open: it is then never folded to make room. Defaults to false. */
  readonly isSidePanelPinned?: boolean | undefined;
  /** The side panel's width in pixels, as the person resized it. Defaults to 280. */
  readonly sidePanelWidth?: number | undefined;
  /** False for an app with no right panel: it then takes no room, not even its strip. Defaults to true. */
  readonly hasRightPanel?: boolean | undefined;
  /** False when the person folded the right panel to its strip themselves. Defaults to true. */
  readonly isRightPanelOpen?: boolean | undefined;
  /** True when the person pinned the right panel open: it is then never folded to make room. Defaults to false. */
  readonly isRightPanelPinned?: boolean | undefined;
  /** The right panel's width in pixels, as the person resized it. Defaults to 380. */
  readonly rightPanelWidth?: number | undefined;
}
