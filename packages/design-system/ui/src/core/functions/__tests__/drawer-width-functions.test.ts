/**
 * Stackra file contract:
 * Purpose: proves the widths of the drawers addressed by the URL on the one drawer scale: a width is held from 400 px
 *          to the widest the window allows (1280 px, less the page strip), a width let go within 40 px of 400, 640 or
 *          960 snaps to it and never to a step the window cannot hold, the arrow keys step between those steps and stop
 *          at the ends, a drag grows the drawer towards the page on either edge, and the remembered widths keep only
 *          valid widths (and `full`), read an old step as the nearest new one, and forget a width equal to the one the
 *          drawer opens at.
 * Boundary: pure functions, no DOM.
 * Runtime: node
 * Governing contract: STA-3051 (resize to 1280 px; a 40 px snap; the width remembered for each kind of drawer); owner
 *          ruling 2026-12-08 (the 400, 640, 960 and full scale, STA-3811); ADR 0022 (test placement).
 */
import { DRAWER_WIDTHS } from "#core/constants/drawer-widths.constant";
import { clampDrawerWidth } from "#core/functions/clamp-drawer-width.function";
import { draggedDrawerWidth } from "#core/functions/dragged-drawer-width.function";
import { drawerMaxWidthOf } from "#core/functions/drawer-max-width-of.function";
import { nextDrawerWidth } from "#core/functions/next-drawer-width.function";
import { parseDrawerWidths } from "#core/functions/parse-drawer-widths.function";
import { snapDrawerWidth } from "#core/functions/snap-drawer-width.function";
import { withDrawerWidth } from "#core/functions/with-drawer-width.function";

describe("drawer widths", () => {
  it("has the three steps with a number: 400, 640 and 960", () => {
    expect(DRAWER_WIDTHS).toEqual({ narrow: 400, standard: 640, wide: 960 });
  });

  it("allows up to 1280 px, or the window less a 64 px strip, and never under 400 px", () => {
    expect(drawerMaxWidthOf(1600)).toBe(1280);
    expect(drawerMaxWidthOf(900)).toBe(836);
    expect(drawerMaxWidthOf(300)).toBe(400);
  });

  it("holds a width inside the range, in whole pixels", () => {
    expect(clampDrawerWidth(100, 1600)).toBe(400);
    expect(clampDrawerWidth(5000, 1600)).toBe(1280);
    expect(clampDrawerWidth(5000, 900)).toBe(836);
    expect(clampDrawerWidth(700.4, 1600)).toBe(700);
    expect(clampDrawerWidth(Number.NaN, 1600)).toBe(640);
  });

  it("snaps a width within 40 px of a step to it, and leaves any other where it is", () => {
    expect(snapDrawerWidth(660, 1600)).toBe(640);
    expect(snapDrawerWidth(600, 1600)).toBe(640);
    expect(snapDrawerWidth(921, 1600)).toBe(960);
    expect(snapDrawerWidth(439, 1600)).toBe(400);
    expect(snapDrawerWidth(441, 1600)).toBe(441);
    expect(snapDrawerWidth(800, 1600)).toBe(800);
  });

  it("never snaps to a step the window cannot hold", () => {
    // The window allows 936 px, so a width near 960 stays where the range holds it.
    expect(snapDrawerWidth(950, 1000)).toBe(936);
  });

  it("steps to the next step with the arrows and stops at the ends", () => {
    expect(nextDrawerWidth(400, 1, 1600)).toBe(640);
    expect(nextDrawerWidth(640, 1, 1600)).toBe(960);
    expect(nextDrawerWidth(960, 1, 1600)).toBe(960);
    expect(nextDrawerWidth(400, -1, 1600)).toBe(400);
    expect(nextDrawerWidth(700, -1, 1600)).toBe(640);
    // A step wider than the window allows is skipped.
    expect(nextDrawerWidth(640, 1, 1000)).toBe(640);
  });

  it("grows towards the page on either edge, held inside the range", () => {
    expect(draggedDrawerWidth(640, 1000, 900, "right", 1600)).toBe(740);
    expect(draggedDrawerWidth(640, 100, 200, "left", 1600)).toBe(740);
    expect(draggedDrawerWidth(640, 1000, 1400, "right", 1600)).toBe(400);
  });

  it("keeps only valid remembered widths, `full` among them", () => {
    expect(
      parseDrawerWidths({
        invoice: 700,
        report: "full",
        broken: "x",
        tiny: 10,
        huge: 99_999,
        half: 700.6,
      }),
    ).toEqual({ invoice: 700, report: "full", half: 701 });
    expect(parseDrawerWidths(null)).toEqual({});
    expect(parseDrawerWidths([700])).toEqual({});
    expect(parseDrawerWidths("700")).toEqual({});
  });

  it("reads a width remembered on an old step as the nearest new step", () => {
    expect(parseDrawerWidths({ order: 560, invoice: 760, report: 1040, free: 820 })).toEqual({
      order: 640,
      invoice: 640,
      report: 960,
      free: 820,
    });
  });

  it("remembers a width for its kind and forgets one equal to the width it opens at", () => {
    expect(withDrawerWidth({}, "invoice", 700, 640)).toEqual({ invoice: 700 });
    expect(withDrawerWidth({}, "invoice", "full", 640)).toEqual({ invoice: "full" });
    expect(withDrawerWidth({ invoice: 700, guardian: 900 }, "invoice", 640, 640)).toEqual({
      guardian: 900,
    });
    expect(withDrawerWidth({ report: 640 }, "report", "full", "full")).toEqual({});
    const widths = { invoice: 700 };
    withDrawerWidth(widths, "invoice", 820, 640);
    expect(widths).toEqual({ invoice: 700 });
  });
});
