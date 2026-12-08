/**
 * Stackra file contract:
 * Purpose: proves the one drawer width scale: its four steps in order, the deprecated sizes of the plain Drawer and of
 *          the drawers addressed by the URL each drawn at the nearest step (560, 720 and 760 at 640, 1040 at 960), a
 *          drawer's own `width` winning over its `size` and `standard` as the default, the step a width is on, and the
 *          width each layer of a stack shows (the top width plus 28 px per layer between it and the top).
 * Boundary: pure functions and data, no DOM.
 * Runtime: node
 * Governing contract: owner ruling 2026-12-08 (400, 640, 960 and full; the old sizes deprecated and mapped to the
 *          nearest step, STA-3811); STA-3811 (a lower layer is the top width plus 28 px per depth); ADR 0022.
 */
import { DrawerWidth } from "#contracts/enums/drawer-width.enum";
import { DRAWER_SIZE_ALIASES } from "#core/constants/drawer-size-aliases.constant";
import { DRAWER_STRIP_WIDTH } from "#core/constants/drawer-strip-width.constant";
import { ROUTE_DRAWER_SIZE_ALIASES } from "#core/constants/route-drawer-size-aliases.constant";
import { drawerWidthOf } from "#core/functions/drawer-width-of.function";
import { drawerWidthStepOf } from "#core/functions/drawer-width-step-of.function";
import { stackedDrawerWidth } from "#core/functions/stacked-drawer-width.function";

describe("the drawer width scale", () => {
  it("has four steps, narrowest first", () => {
    expect([...DrawerWidth]).toEqual(["narrow", "standard", "wide", "full"]);
  });

  it("draws the plain Drawer's old sizes at the nearest step", () => {
    // sm 400 stays 400; md 560 and lg 720 are nearest to 640.
    expect(DRAWER_SIZE_ALIASES).toEqual({
      sm: "narrow",
      md: "standard",
      lg: "standard",
      full: "full",
    });
  });

  it("draws the old sizes of a drawer addressed by the URL at the nearest step", () => {
    // narrow 560 and standard 760 are nearest to 640; wide 1040 to 960.
    expect(ROUTE_DRAWER_SIZE_ALIASES).toEqual({
      narrow: "standard",
      standard: "standard",
      wide: "wide",
      full: "full",
    });
  });

  it("opens at `width`, else at the step of the old `size`, else at `standard`", () => {
    expect(drawerWidthOf("wide", "sm", DRAWER_SIZE_ALIASES)).toBe("wide");
    expect(drawerWidthOf(undefined, "sm", DRAWER_SIZE_ALIASES)).toBe("narrow");
    expect(drawerWidthOf(undefined, "lg", DRAWER_SIZE_ALIASES)).toBe("standard");
    expect(drawerWidthOf(undefined, "narrow", ROUTE_DRAWER_SIZE_ALIASES)).toBe("standard");
    expect(drawerWidthOf(undefined, "wide", ROUTE_DRAWER_SIZE_ALIASES)).toBe("wide");
    expect(drawerWidthOf("narrow", "wide", ROUTE_DRAWER_SIZE_ALIASES)).toBe("narrow");
    expect(drawerWidthOf(undefined, undefined, DRAWER_SIZE_ALIASES)).toBe("standard");
    expect(drawerWidthOf(undefined, undefined, ROUTE_DRAWER_SIZE_ALIASES)).toBe("standard");
  });

  it("names the step a width is on, and none between steps", () => {
    expect(drawerWidthStepOf(400)).toBe("narrow");
    expect(drawerWidthStepOf(640)).toBe("standard");
    expect(drawerWidthStepOf(960)).toBe("wide");
    expect(drawerWidthStepOf(null)).toBe("full");
    expect(drawerWidthStepOf(700)).toBeUndefined();
  });

  it("draws each layer under the top one at the top width plus a 28 px strip per layer between", () => {
    expect(DRAWER_STRIP_WIDTH).toBe(28);
    expect(stackedDrawerWidth(640, 3, 3)).toBe(640);
    expect(stackedDrawerWidth(640, 2, 3)).toBe(668);
    expect(stackedDrawerWidth(640, 1, 3)).toBe(696);
    expect(stackedDrawerWidth(400, 1, 2)).toBe(428);
    // A full top layer leaves the widths to the room the area has.
    expect(stackedDrawerWidth(null, 1, 2)).toBeNull();
    // A layer is never narrower than the top one.
    expect(stackedDrawerWidth(960, 3, 2)).toBe(960);
  });
});
