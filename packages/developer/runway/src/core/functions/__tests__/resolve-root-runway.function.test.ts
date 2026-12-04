/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveRootRunway` (plan item A42, and the owner's direction of 2026-12-04): a root that
 *          names no environment gets all four with `RUNWAY_DEFAULTS` and `hosting: compose`, and a root that writes
 *          every default out resolves exactly like it (the coordinator's fixture); a root that names some
 *          environments gets exactly those; a deployed environment with no `destinations` gets its services
 *          destination from the hosting preset, `compose` (owner ruling 2; the engine's cloud is no preset in 0.34.0,
 *          only an environment's own `destinations` can name it); dev never gets one; an environment with its own `destinations` keeps
 *          exactly them; an unknown preset applies nothing and stays for the schema to refuse; a value the file sets
 *          always wins; each of the template's three shipped root runways keeps every value it sets.
 * Boundary: test only; pure, apart from reading the fixture files beside it (copies of the template's
 *           `runway.yaml`, `starter/internal/root-runway.yaml` and `starter/minimal/root-runway.yaml` at 20a177a,
 *           and `written-defaults-root-runway`, a root that writes out every default of the table).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296; plan A42 (rulings 1 and 2 of 2026-12-04).
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

import { RunwayValueSource } from "#core/enums/runway-value-source.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { mergeRunwayLayers } from "#core/functions/merge-runway-layers.function";
import { parseRunway } from "#core/functions/parse-runway.function";
import { resolveRootRunway } from "#core/functions/resolve-root-runway.function";

/** The template's shipped root runways, by fixture name. */
const TEMPLATE_ROOTS = [
  "template-root-runway",
  "template-internal-root-runway",
  "template-minimal-root-runway",
];

/** A fixture file beside this test, parsed. */
const fixture = (name: string): unknown =>
  parse(readFileSync(new URL(`./fixtures/${name}.fixture.yaml`, import.meta.url), "utf8"));

/** The source of the value at `path` in a resolved root. */
const sourceAt = (resolved: ReturnType<typeof resolveRootRunway>, ...path: string[]) =>
  resolved.entries.find((entry) => entry.path.join("\u0000") === path.join("\u0000"))?.source;

/** Whether `value` is a mapping with no key (`staging: {}`). */
const isEmptyMapping = (value: unknown): boolean =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.keys(value).length === 0;

/** The environments block of a resolved value. */
const environmentsOf = (resolved: ReturnType<typeof resolveRootRunway>) =>
  (resolved.value as { environments: Record<string, Record<string, unknown>> }).environments;

describe("resolveRootRunway", () => {
  it("gives a root that names no environment all four, with the built-in defaults", () => {
    const resolved = resolveRootRunway({ version: 3, project: "shop", environments: {} });
    expect(resolved.value).toEqual({
      version: 3,
      project: "shop",
      hosting: "compose",
      environments: {
        dev: { infra: { gateway: { port: 4000, dashboard: 9400 } }, lanes: { portStep: 100 } },
        preview: {
          destinations: { services: "compose" },
          tier: "staging",
          deploy: { on: "pull-request" },
          ttl: "7d",
          data: "synthetic",
        },
        staging: {
          destinations: { services: "compose" },
          tier: "staging",
          deploy: { on: "merge-to-main" },
        },
        production: {
          destinations: { services: "compose" },
          tier: "launch",
          deploy: { on: "promote" },
        },
      },
    });
    expect(Object.keys(environmentsOf(resolved))).toEqual([
      "dev",
      "preview",
      "staging",
      "production",
    ]);
    expect(sourceAt(resolved, "environments", "dev", "lanes", "portStep")).toBe(
      RunwayValueSource.BuiltIn,
    );
    expect(sourceAt(resolved, "environments", "production", "tier")).toBe(
      RunwayValueSource.BuiltIn,
    );
    expect(sourceAt(resolved, "hosting")).toBe(RunwayValueSource.BuiltIn);
    expect(sourceAt(resolved, "project")).toBe(RunwayValueSource.Root);
    expect(resolved.hosting).toEqual({ preset: "compose", source: RunwayValueSource.BuiltIn });
    // Self-hosting needs no vendor account: no engine cloud, no region, no account is guessed.
    expect(JSON.stringify(resolved.value)).not.toMatch(/encore|region|account/);
  });

  it("resolves a root that writes every default out exactly like one that writes none", () => {
    const written = resolveRootRunway(fixture("written-defaults-root-runway"));
    const empty = resolveRootRunway({
      version: 3,
      project: "acme-platform",
      product: { key: "acme" },
      environments: {},
    });
    expect(written.value).toEqual(empty.value);
    expect(written.hosting.preset).toBe(empty.hosting.preset);
    // Same values, now the file's own.
    expect(sourceAt(written, "environments", "staging", "deploy", "on")).toBe(
      RunwayValueSource.Root,
    );
  });

  it("gives a root that names some environments exactly those", () => {
    const resolved = resolveRootRunway({
      version: 3,
      project: "shop",
      environments: { production: {} },
    });
    expect(Object.keys(environmentsOf(resolved))).toEqual(["production"]);
    expect(environmentsOf(resolved)["production"]).toEqual({
      destinations: { services: "compose" },
      tier: "launch",
      deploy: { on: "promote" },
    });
  });

  it("lets every value the file sets win over a default", () => {
    const resolved = resolveRootRunway({
      version: 3,
      project: "shop",
      environments: {
        dev: { lanes: { portStep: 10, enabled: false } },
        production: { tier: "scale" },
      },
    });
    expect(resolved.value).toMatchObject({
      environments: {
        dev: { lanes: { portStep: 10, enabled: false }, infra: { gateway: { port: 4000 } } },
        production: { tier: "scale" },
      },
    });
    expect(sourceAt(resolved, "environments", "dev", "lanes", "portStep")).toBe(
      RunwayValueSource.Root,
    );
    expect(sourceAt(resolved, "environments", "production", "tier")).toBe(RunwayValueSource.Root);
  });

  it("sends a deployed environment's services to compose by default, and never dev", () => {
    const resolved = resolveRootRunway({
      version: 3,
      project: "shop",
      environments: { dev: {}, staging: { region: "me" }, production: {} },
    });
    const environments = environmentsOf(resolved);
    expect(environments["staging"]?.["destinations"]).toEqual({ services: "compose" });
    expect(environments["production"]?.["destinations"]).toEqual({ services: "compose" });
    expect(environments["dev"]?.["destinations"]).toBeUndefined();
    expect(sourceAt(resolved, "environments", "staging", "destinations", "services")).toBe(
      RunwayValueSource.Preset,
    );
    expect(JSON.stringify(resolved.value)).not.toContain("encore-cloud");
  });

  it("offers no engine-cloud preset: only an environment's own destinations can name that destination", () => {
    const named = resolveRootRunway({
      version: 3,
      project: "shop",
      environments: { production: { destinations: { services: "encore-cloud" } } },
    });
    expect(environmentsOf(named)["production"]?.["destinations"]).toEqual({
      services: "encore-cloud",
    });
    const preset = resolveRootRunway({
      version: 3,
      project: "shop",
      hosting: "encore-cloud",
      environments: {},
    });
    // Not a preset: no destination comes from it, and the schema refuses the value.
    expect(JSON.stringify(environmentsOf(preset))).not.toContain("encore-cloud");
  });

  it("leaves an environment that names its destinations as written", () => {
    const resolved = resolveRootRunway({
      version: 3,
      project: "docs",
      environments: { production: { destinations: { docs: "cloudflare-workers" } } },
    });
    expect(environmentsOf(resolved)["production"]?.["destinations"]).toEqual({
      docs: "cloudflare-workers",
    });
  });

  it("applies no preset for an unknown one and leaves it for the schema to refuse", () => {
    const resolved = resolveRootRunway({
      version: 3,
      project: "shop",
      hosting: "aws-ecs",
      environments: { production: {} },
    });
    expect(resolved.value).toMatchObject({ hosting: "aws-ecs" });
    expect(environmentsOf(resolved)["production"]?.["destinations"]).toBeUndefined();
  });

  it("makes no environment for a root with no environments key, so the schema still refuses it", () => {
    const resolved = resolveRootRunway({ version: 3, project: "shop" });
    expect(resolved.value).toEqual({ version: 3, project: "shop", hosting: "compose" });
    expect(() => parseRunway("root", resolved.value)).toThrow(RunwayInvalidError);
  });

  it("returns a document that is not a mapping unchanged", () => {
    expect(resolveRootRunway(null).value).toBeNull();
    expect(resolveRootRunway("version: 3").entries).toEqual([]);
  });

  it.each(TEMPLATE_ROOTS)("keeps every value the template's %s sets", (name) => {
    const document = fixture(name);
    const resolved = resolveRootRunway(document);
    const written = mergeRunwayLayers([
      { value: document, source: RunwayValueSource.Root },
    ]).entries;
    expect(written.length).toBeGreaterThan(0);
    // An empty mapping the file writes (`staging: {}`) may gain defaults; every other value it sets stays.
    for (const entry of written.filter(({ value }) => !isEmptyMapping(value)))
      expect(resolved.entries).toContainEqual(entry);
    // A file that names its environments gets no environment it did not name.
    const named = Object.keys((document as { environments: object }).environments);
    expect(Object.keys(environmentsOf(resolved)).sort()).toEqual([...named].sort());
  });
});
