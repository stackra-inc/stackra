/**
 * Stackra file contract:
 * Purpose: proves the state a drawer addressed by the URL keeps in its address: `?step=` counts from 1, the first step
 *          has no parameter and a value naming no step falls back to the first; `?layer=` holds the stacked layers
 *          joined by dots, at most two of them, none means no parameter, and closing a layer closes the layers over
 *          it.
 * Boundary: pure functions, no DOM.
 * Runtime: node
 * Governing contract: STA-3051 (`?step=N` holds the step and `?layer=` the layer); ADR 0317 (decision 2); ADR 0022.
 */
import { ROUTE_DRAWER_PARAMS } from "#core/constants/route-drawer-params.constant";
import { drawerLayersValue } from "#core/functions/drawer-layers-value.function";
import { drawerStepValue } from "#core/functions/drawer-step-value.function";
import { parseDrawerLayers } from "#core/functions/parse-drawer-layers.function";
import { parseDrawerStep } from "#core/functions/parse-drawer-step.function";
import { withDrawerLayer } from "#core/functions/with-drawer-layer.function";

describe("drawer address", () => {
  it("names its parameters step and layer", () => {
    expect(ROUTE_DRAWER_PARAMS).toEqual({ step: "step", layer: "layer" });
  });

  it("reads ?step= from 1 and falls back to the first step", () => {
    expect(parseDrawerStep("2", 3)).toBe(1);
    expect(parseDrawerStep("3", 3)).toBe(2);
    expect(parseDrawerStep(null, 3)).toBe(0);
    expect(parseDrawerStep("9", 3)).toBe(0);
    expect(parseDrawerStep("0", 3)).toBe(0);
    expect(parseDrawerStep("-1", 3)).toBe(0);
    expect(parseDrawerStep("1.5", 3)).toBe(0);
    expect(parseDrawerStep("x", 3)).toBe(0);
    expect(parseDrawerStep("2", 0)).toBe(0);
  });

  it("writes no parameter for the first step and the 1-based number otherwise", () => {
    expect(drawerStepValue(0)).toBeNull();
    expect(drawerStepValue(1)).toBe("2");
    expect(drawerStepValue(2)).toBe("3");
    expect(drawerStepValue(-1)).toBeNull();
    expect(drawerStepValue(Number.NaN)).toBeNull();
    // What is written reads back as the same step.
    expect(parseDrawerStep(drawerStepValue(2), 3)).toBe(2);
  });

  it("reads at most two stacked layers, bottom first, skipping empty ids", () => {
    expect(parseDrawerLayers("guardian.edit")).toEqual(["guardian", "edit"]);
    expect(parseDrawerLayers("guardian.edit.more")).toEqual(["guardian", "edit"]);
    expect(parseDrawerLayers("guardian..edit")).toEqual(["guardian", "edit"]);
    expect(parseDrawerLayers("")).toEqual([]);
    expect(parseDrawerLayers(null)).toEqual([]);
  });

  it("writes the layers joined by dots, and no parameter for none", () => {
    expect(drawerLayersValue(["guardian", "edit"])).toBe("guardian.edit");
    expect(drawerLayersValue([])).toBeNull();
  });

  it("opens a layer in its slot and closes it with every layer over it", () => {
    expect(withDrawerLayer([], 0, "guardian")).toEqual(["guardian"]);
    expect(withDrawerLayer(["guardian"], 1, "edit")).toEqual(["guardian", "edit"]);
    expect(withDrawerLayer(["guardian", "edit"], 0, "notes")).toEqual(["notes"]);
    expect(withDrawerLayer(["guardian", "edit"], 1, null)).toEqual(["guardian"]);
    expect(withDrawerLayer(["guardian", "edit"], 0, null)).toEqual([]);
  });
});
