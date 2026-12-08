/**
 * Stackra file contract:
 * Purpose: `adaptiveAsidesOf`, the shell's layout policy for its two asides: space goes to what is in focus, in the
 *          order the top drawer, the main area (at least 720 px), the right panel, then the side panel. An open drawer
 *          in a window under 1680 px folds the side panel to the rail; a wide or full drawer folds both asides (the
 *          right panel to its 40 px strip of tab icons); then, while the main area would be under 720 px, the side
 *          panel gives way first and the right panel second. A panel the person pinned open is never folded, and one
 *          they folded themselves stays folded. It names the asides it folded to make room, so the app shows the
 *          "Folded to make room" note beside each.
 * Boundary: a pure function of the window, the drawer and the person's choices; it renders nothing and keeps no
 *           state. The app calls it and drives the Sidebar's controlled `isCollapsed` and its right panel from the
 *           answer, so the parts never fold themselves. Below 1024 px the asides are sheets (the Sidebar's
 *           `collapseBelow`), which this leaves to them. Widths are CSS pixels, so right-to-left changes nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0317 (decisions 1 and 4); STA-3811 (the adaptive asides, owner 2026-12-08).
 */
import type { AdaptiveAsides } from "#contracts/types/adaptive-asides.type";
import type { AdaptiveAsidesInput } from "#contracts/types/adaptive-asides-input.type";

/** The rail's width in pixels: it never folds. */
const RAIL = 52;
/** The width of the right panel's strip of tab icons, which it folds to. */
const STRIP = 40;
/** The narrowest the main area may be before an aside gives way. */
const MIN_MAIN = 720;
/** Below this window width, an open drawer folds the side panel. */
const FOLD_BELOW = 1680;

/**
 * Lays the two asides out for a window, a drawer and the person's choices.
 * @param input - the window's width, the drawer's step, and each aside's choice, pin and width
 * @returns each aside's state, the asides folded to make room, whether the note shows and the main area's width
 */
export function adaptiveAsidesOf({
  windowWidth,
  drawer,
  isSidePanelOpen = true,
  isSidePanelPinned = false,
  sidePanelWidth = 280,
  hasRightPanel = true,
  isRightPanelOpen = true,
  isRightPanelPinned = false,
  rightPanelWidth = 380,
}: AdaptiveAsidesInput): AdaptiveAsides {
  const isWide = drawer === "wide" || drawer === "full";
  // The drawer's rule first: any drawer folds the side panel in a narrow window, a wide one folds both asides.
  const drawerFoldsSide = drawer !== undefined && (isWide || windowWidth < FOLD_BELOW);
  let side = isSidePanelOpen && (isSidePanelPinned || !drawerFoldsSide);
  let right = hasRightPanel && isRightPanelOpen && (isRightPanelPinned || !isWide);
  const mainWidth = (): number =>
    windowWidth -
    RAIL -
    (side ? sidePanelWidth : 0) -
    (hasRightPanel ? (right ? rightPanelWidth : STRIP) : 0);
  // Then the main area's floor: the side panel gives way first, the right panel second; a pin holds either.
  if (mainWidth() < MIN_MAIN && !isSidePanelPinned) side = false;
  if (mainWidth() < MIN_MAIN && !isRightPanelPinned) right = false;
  const foldedToMakeRoom = [
    ...(isSidePanelOpen && !side ? (["side-panel"] as const) : []),
    ...(hasRightPanel && isRightPanelOpen && !right ? (["right-panel"] as const) : []),
  ];
  return {
    sidePanel: side ? "open" : "folded",
    rightPanel: hasRightPanel ? (right ? "open" : "strip") : "none",
    foldedToMakeRoom,
    isNoteShown: foldedToMakeRoom.length > 0,
    mainWidth: mainWidth(),
  };
}
