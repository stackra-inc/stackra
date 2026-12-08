/**
 * Stackra file contract:
 * Purpose: proves the widths of the drawers addressed by the URL: a width is held from 480 px to the widest the window
 *          allows (1280 px, less the page strip), a width let go within 40 px of 560, 760 or 1040 snaps to it and
 *          never to a size the window cannot hold, the arrow keys step between the sizes and stop at the ends, a drag
 *          grows the drawer towards the page on either edge, and the remembered widths keep only valid widths and
 *          forget a width equal to the size the drawer opens at.
 * Boundary: pure functions, no DOM.
 * Runtime: node
 * Governing contract: STA-3051 (sizes 560, 760, 1040 and full; resize from 480 to 1280 px; a 40 px snap; the width
 *          remembered for each kind of drawer); ADR 0022 (test placement).
 */
import { ROUTE_DRAWER_WIDTHS } from "#core/constants/route-drawer-widths.constant";
import { clampDrawerWidth } from "#core/functions/clamp-drawer-width.function";
import { draggedDrawerWidth } from "#core/functions/dragged-drawer-width.function";
import { drawerMaxWidthOf } from "#core/functions/drawer-max-width-of.function";
import { nextDrawerWidth } from "#core/functions/next-drawer-width.function";
import { parseDrawerWidths } from "#core/functions/parse-drawer-widths.function";
import { snapDrawerWidth } from "#core/functions/snap-drawer-width.function";
import { withDrawerWidth } from "#core/functions/with-drawer-width.function";

describe("drawer widths", () => {
  it("has the three sizes 560, 760 and 1040", () => {
    expect(ROUTE_DRAWER_WIDTHS).toEqual({ narrow: 560, standard: 760, wide: 1040 });
  });

  it("allows up to 1280 px, or the window less a 64 px strip, and never under 480 px", () => {
    expect(drawerMaxWidthOf(1600)).toBe(1280);
    expect(drawerMaxWidthOf(900)).toBe(836);
    expect(drawerMaxWidthOf(400)).toBe(480);
  });

  it("holds a width inside the range, in whole pixels", () => {
    expect(clampDrawerWidth(100, 1600)).toBe(480);
    expect(clampDrawerWidth(5000, 1600)).toBe(1280);
    expect(clampDrawerWidth(5000, 900)).toBe(836);
    expect(clampDrawerWidth(700.4, 1600)).toBe(700);
    expect(clampDrawerWidth(Number.NaN, 1600)).toBe(560);
  });

  it("snaps a width within 40 px of a size to it, and leaves any other where it is", () => {
    expect(snapDrawerWidth(780, 1600)).toBe(760);
    expect(snapDrawerWidth(720, 1600)).toBe(760);
    expect(snapDrawerWidth(1001, 1600)).toBe(1040);
    expect(snapDrawerWidth(599, 1600)).toBe(560);
    expect(snapDrawerWidth(601, 1600)).toBe(601);
    expect(snapDrawerWidth(900, 1600)).toBe(900);
  });

  it("never snaps to a size the window cannot hold", () => {
    // The window allows 936 px, so a width near 1040 stays where the range holds it.
    expect(snapDrawerWidth(1030, 1000)).toBe(936);
  });

  it("steps to the next size with the arrows and stops at the ends", () => {
    expect(nextDrawerWidth(560, 1, 1600)).toBe(760);
    expect(nextDrawerWidth(760, 1, 1600)).toBe(1040);
    expect(nextDrawerWidth(1040, 1, 1600)).toBe(1040);
    expect(nextDrawerWidth(560, -1, 1600)).toBe(560);
    expect(nextDrawerWidth(800, -1, 1600)).toBe(760);
    // A size wider than the window allows is skipped.
    expect(nextDrawerWidth(760, 1, 1000)).toBe(760);
  });

  it("grows towards the page on either edge, held inside the range", () => {
    expect(draggedDrawerWidth(560, 1000, 900, "right", 1600)).toBe(660);
    expect(draggedDrawerWidth(560, 100, 200, "left", 1600)).toBe(660);
    expect(draggedDrawerWidth(560, 1000, 1200, "right", 1600)).toBe(480);
  });

  it("keeps only valid remembered widths", () => {
    expect(
      parseDrawerWidths({ invoice: 700, broken: "x", tiny: 10, huge: 99_999, half: 640.6 }),
    ).toEqual({
      invoice: 700,
      half: 641,
    });
    expect(parseDrawerWidths(null)).toEqual({});
    expect(parseDrawerWidths([700])).toEqual({});
    expect(parseDrawerWidths("700")).toEqual({});
  });

  it("remembers a width for its kind and forgets one equal to the size it opens at", () => {
    expect(withDrawerWidth({}, "invoice", 700, 560)).toEqual({ invoice: 700 });
    expect(withDrawerWidth({ invoice: 700, guardian: 900 }, "invoice", 560, 560)).toEqual({
      guardian: 900,
    });
    const widths = { invoice: 700 };
    withDrawerWidth(widths, "invoice", 820, 560);
    expect(widths).toEqual({ invoice: 700 });
  });
});
