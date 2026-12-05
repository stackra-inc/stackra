/**
 * Stackra file contract:
 * Purpose: unit tests of `RUNWAY_DEFAULTS` (plan item A42, the owner's direction of 2026-12-04): the one table of
 *          root defaults is what the published root schema says: `hosting.default`, `environments.default` (the
 *          four environments as the loader fills them), the `required` list of must-have top keys, and a
 *          "Must have" or "Recommended" mark at the start of the description of every key the table levels, whose
 *          prose names the same default values. It
 *          also holds the self-host rule: no row reaches a vendor's cloud or names the retired engine app key.
 * Boundary: test only; reads the published `schema/root.json` of this package, writes nothing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296; plan A42.
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";

import { RUNWAY_DEFAULTS } from "#core/constants/runway-defaults.constant";
import { RunwayKeyLevel } from "#core/enums/runway-key-level.enum";
import { resolveRootRunway } from "#core/functions/resolve-root-runway.function";

/** A JSON Schema node, as far as this test reads one. */
type Node = {
  readonly description?: string;
  readonly default?: unknown;
  readonly required?: readonly string[];
  readonly properties?: Record<string, Node>;
  readonly $defs?: Record<string, Node>;
};

/** The published root schema. */
const schema = JSON.parse(
  readFileSync(new URL("../../../../schema/root.json", import.meta.url), "utf8"),
) as Node;

/** The mark a description starts with for each level. */
const MARK = { [RunwayKeyLevel.Must]: "Must have", [RunwayKeyLevel.Recommended]: "Recommended" };

/** The schema node that describes a row: the top key, or the environment key under `$defs.environment`. */
const describedBy = (path: readonly string[]): Node | undefined =>
  path[0] === "environments" && path[2] !== undefined
    ? schema.$defs?.["environment"]?.properties?.[path[2]]
    : schema.properties?.[path[0] ?? ""];

describe("RUNWAY_DEFAULTS", () => {
  it("is the published hosting default and environments default", () => {
    const filled = resolveRootRunway({ version: 3, project: "shop", environments: {} }).value as {
      hosting: unknown;
      environments: unknown;
    };
    expect(schema.properties?.["hosting"]?.default).toBe(filled.hosting);
    expect(schema.properties?.["environments"]?.default).toEqual(filled.environments);
  });

  it("marks every levelled key in the published descriptions", () => {
    for (const row of RUNWAY_DEFAULTS) {
      const node = describedBy(row.path);
      expect(node, row.path.join(".")).toBeDefined();
      // A key that holds rows of both levels (`destinations` must, `domains.zone` recommended) carries the stronger.
      const levels = RUNWAY_DEFAULTS.filter((other) => describedBy(other.path) === node).map(
        ({ level }) => level,
      );
      const strongest = levels.includes(RunwayKeyLevel.Must)
        ? RunwayKeyLevel.Must
        : RunwayKeyLevel.Recommended;
      expect(node?.description?.startsWith(MARK[strongest]), row.path.join(".")).toBe(true);
    }
  });

  it("states in each levelled key's description the same default values as the table", () => {
    // The prose repeats the defaults for the reader; this holds it to the table, value by value.
    for (const row of RUNWAY_DEFAULTS.filter(({ value }) => value !== undefined))
      expect(describedBy(row.path)?.description, row.path.join(".")).toContain(String(row.value));
  });

  it("lists the must-have top keys as required", () => {
    const must = RUNWAY_DEFAULTS.filter(
      ({ path, level }) => path.length === 1 && level === RunwayKeyLevel.Must,
    );
    for (const { path } of must) expect(schema.required).toContain(path[0]);
  });

  it("reaches no vendor's cloud and names no retired key", () => {
    const text = JSON.stringify(RUNWAY_DEFAULTS);
    expect(text).not.toMatch(/encore|aws|gcp|cloudflare|account/);
    // The removed block is published only as a refusal.
    expect(schema.properties?.["providers"]?.properties?.["encore"]).toMatchObject({ not: {} });
  });
});
