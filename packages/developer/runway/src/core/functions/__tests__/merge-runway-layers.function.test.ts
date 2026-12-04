/**
 * Stackra file contract:
 * Purpose: unit tests of `mergeRunwayLayers`, the one merge rule of Runway's layers (plan item A42): mappings merge key
 *          by key with the higher layer's keys first, an array or scalar replaces whole, every leaf carries the layer
 *          that set it (a per-path source function included), and the result shares no object with a layer.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296; plan A42.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayValueSource } from "#core/enums/runway-value-source.enum";
import { mergeRunwayLayers } from "#core/functions/merge-runway-layers.function";

describe("mergeRunwayLayers", () => {
  it("merges mappings key by key, the higher layer's keys first", () => {
    const { value, entries } = mergeRunwayLayers([
      {
        value: { lanes: { portStep: 100 }, infra: { gateway: { port: 4000 } } },
        source: "built-in",
      },
      { value: { lanes: { enabled: true }, project: "shop" }, source: "root" },
    ]);
    expect(value).toEqual({
      lanes: { enabled: true, portStep: 100 },
      project: "shop",
      infra: { gateway: { port: 4000 } },
    });
    expect(Object.keys(value as object)).toEqual(["lanes", "project", "infra"]);
    expect(entries).toEqual([
      { path: ["lanes", "enabled"], value: true, source: RunwayValueSource.Root },
      { path: ["lanes", "portStep"], value: 100, source: RunwayValueSource.BuiltIn },
      { path: ["project"], value: "shop", source: RunwayValueSource.Root },
      { path: ["infra", "gateway", "port"], value: 4000, source: RunwayValueSource.BuiltIn },
    ]);
  });

  it("replaces an array or a scalar whole, and lets the higher value win", () => {
    const { value, entries } = mergeRunwayLayers([
      { value: { regions: ["me", "eu"], port: 4000, gateway: { port: 1 } }, source: "built-in" },
      { value: { regions: ["eu"], port: 5000, gateway: 7 }, source: "root" },
    ]);
    expect(value).toEqual({ regions: ["eu"], port: 5000, gateway: 7 });
    expect(entries.map(({ source }) => source)).toEqual(["root", "root", "root"]);
  });

  it("keeps a lower layer's keys under an empty mapping, and reports an empty mapping leaf", () => {
    const { value, entries } = mergeRunwayLayers([
      { value: { environments: { dev: { lanes: { portStep: 100 } } } }, source: "built-in" },
      { value: { environments: {}, requires: {} }, source: "member" },
    ]);
    expect(value).toEqual({ environments: { dev: { lanes: { portStep: 100 } } }, requires: {} });
    expect(entries).toEqual([
      {
        path: ["environments", "dev", "lanes", "portStep"],
        value: 100,
        source: RunwayValueSource.BuiltIn,
      },
      { path: ["requires"], value: {}, source: RunwayValueSource.Member },
    ]);
  });

  it("takes a source per path, and keeps a key that holds a dot whole", () => {
    const { entries } = mergeRunwayLayers([
      {
        value: { config: { "queue.broker": { driver: "topic" } } },
        source: (path) => (path.includes("queue.broker") ? "preset" : "root"),
      },
    ]);
    expect(entries).toEqual([
      { path: ["config", "queue.broker", "driver"], value: "topic", source: "preset" },
    ]);
  });

  it("returns fresh values, so changing the result changes no layer", () => {
    const layer = Object.freeze({ lanes: Object.freeze({ repos: Object.freeze(["a"]) }) });
    const { value } = mergeRunwayLayers([{ value: layer, source: "built-in" }]);
    (value as { lanes: { repos: string[] } }).lanes.repos.push("b");
    expect(layer.lanes.repos).toEqual(["a"]);
  });
});
