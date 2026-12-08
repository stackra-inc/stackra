/**
 * Stackra file contract:
 * Purpose: proves the layer limits and forms of the drawers addressed by the URL: a stack holds three layers (the
 *          drawer and two stacked over it) and refuses a fourth, the third opens as a page whatever size it asked for,
 *          and the window width picks the form: a side drawer from 900 px (room for a preview from 1024 px), a bottom
 *          sheet below, and the phone form below 640 px.
 * Boundary: pure functions, no DOM.
 * Runtime: node
 * Governing contract: STA-3051 (at most 3 layers, the third a page, a fourth refused; a bottom sheet below 900 px and a
 *          form on the full screen below 640 px); ADR 0022.
 */
import { DRAWER_MAX_DEPTH } from "#core/constants/drawer-max-depth.constant";
import { canOpenDrawerLayer } from "#core/functions/can-open-drawer-layer.function";
import { drawerLayerSize } from "#core/functions/drawer-layer-size.function";
import { drawerLayoutOf } from "#core/functions/drawer-layout-of.function";

describe("drawer layers", () => {
  it("opens three layers and refuses a fourth", () => {
    expect(DRAWER_MAX_DEPTH).toBe(3);
    expect(canOpenDrawerLayer(1)).toBe(true);
    expect(canOpenDrawerLayer(2)).toBe(true);
    expect(canOpenDrawerLayer(3)).toBe(true);
    expect(canOpenDrawerLayer(4)).toBe(false);
    expect(canOpenDrawerLayer(0)).toBe(false);
    expect(canOpenDrawerLayer(1.5)).toBe(false);
  });

  it("opens the third layer as a page", () => {
    expect(drawerLayerSize(1, "narrow")).toBe("narrow");
    expect(drawerLayerSize(2, "wide")).toBe("wide");
    expect(drawerLayerSize(3, "narrow")).toBe("full");
    expect(drawerLayerSize(3, "standard")).toBe("full");
  });

  it("picks the form from the window width", () => {
    expect(drawerLayoutOf(1440)).toBe("wide");
    expect(drawerLayoutOf(1024)).toBe("wide");
    expect(drawerLayoutOf(1023)).toBe("side");
    expect(drawerLayoutOf(900)).toBe("side");
    expect(drawerLayoutOf(899)).toBe("sheet");
    expect(drawerLayoutOf(640)).toBe("sheet");
    expect(drawerLayoutOf(639)).toBe("phone");
    expect(drawerLayoutOf(375)).toBe("phone");
  });
});
