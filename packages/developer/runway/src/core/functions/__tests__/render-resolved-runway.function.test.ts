/**
 * Stackra file contract:
 * Purpose: unit tests of `renderResolvedRunway` (plan item A42, recommendation 3): every leaf ends with its source,
 *          mappings are blocks and arrays are flow values, strings YAML would misread are quoted, and the text parses
 *          back to the value.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296; plan A42.
 */
import { describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

import { RunwayValueSource } from "#core/enums/runway-value-source.enum";
import { mergeRunwayLayers } from "#core/functions/merge-runway-layers.function";
import { renderResolvedRunway } from "#core/functions/render-resolved-runway.function";

describe("renderResolvedRunway", () => {
  it("marks every leaf with its source", () => {
    const resolved = mergeRunwayLayers([
      { value: { lanes: { portStep: 100 } }, source: RunwayValueSource.BuiltIn },
      { value: { version: 3, project: "shop", lanes: {} }, source: RunwayValueSource.Root },
    ]);
    expect(renderResolvedRunway(resolved)).toBe(
      [
        "version: 3 # root",
        "project: shop # root",
        "lanes:",
        "  portStep: 100 # built-in",
        "",
      ].join("\n"),
    );
  });

  it("quotes what YAML would misread and parses back to the value", () => {
    const value = {
      $schema: "@stackra/runway/schema/root.json",
      encore: { env: "preview-${pr}" },
      app: "",
      on: "yes",
      cidr: "10.59.0.0/16",
      ref: "ref:aws.accounts.shared",
      hosts: "*.localhost",
      regions: ["me", "eu"],
      records: [{ name: "a.example", type: "TXT" }],
      "queue.broker": { driver: "topic" },
      requires: {},
      enabled: false,
    };
    const text = renderResolvedRunway(
      mergeRunwayLayers([{ value, source: RunwayValueSource.Member }]),
    );
    expect(text).toContain('$schema: "@stackra/runway/schema/root.json" # member');
    expect(text).toContain("regions: [me, eu] # member");
    expect(text).toContain("requires: {} # member");
    expect(parse(text)).toEqual(value);
  });
});
