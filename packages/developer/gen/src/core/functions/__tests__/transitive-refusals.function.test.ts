/**
 * Stackra file contract:
 * Purpose: unit tests of `manifestPackages` and `transitiveRefusals`: os's chain (identity, whose drivers need
 *          config, scope and storage, which need entitlements) refused in one run with paste-ready lines, a cycle
 *          ending, and a package without a resolvable manifest reported as is. A package with commands brings the
 *          console, and `@stackra/cache` brings the query cache evictor's `@stackra/actions`, so a new service's
 *          missing set (cache, config, storage, then actions, console and events) is named in one run (R1 of the
 *          0.34.0 CLI test matrix, STA-3471).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 10).
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { manifestPackages } from "#core/functions/manifest-packages.function";
import { transitiveRefusals } from "#core/functions/transitive-refusals.function";
import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";

const CODE = "generated_dependency_missing";

/** A manifest whose one driver candidate injects a token from each of `from`. */
function wiring(...from: string[]): StackraManifest {
  return {
    drivers: [
      {
        key: "x",
        classes: {
          a: {
            class: "A",
            from: "@stackra/x",
            deps: from.map((f) => ({ class: { name: "T", from: f } })),
          },
        },
      },
    ],
  } as unknown as StackraManifest;
}

describe("manifestPackages", () => {
  it("lists the @stackra packages drivers wire from, never a subpath or a foreign package", () => {
    expect(manifestPackages(wiring("@stackra/scope/node", "@stackra/config", "zod"))).toEqual([
      "@stackra/config",
      "@stackra/scope",
    ]);
  });
});

describe("manifestPackages beyond the driver tables", () => {
  it("adds @stackra/console for a package with commands, and nothing for one without", () => {
    const commands = {
      package: "@stackra/x",
      commands: [{ class: "XCommand", file: "src/x.command.ts" }],
    } as unknown as StackraManifest;
    expect(manifestPackages(commands)).toEqual(["@stackra/console"]);
    const none = { package: "@stackra/x", commands: [] } as unknown as StackraManifest;
    expect(manifestPackages(none)).toEqual([]);
  });

  it("adds the packages of the server contributions gen binds for the package (the cache's evictor)", () => {
    // The cache's own manifest: no driver or service names @stackra/actions, but a service that declares the cache
    // gets the QueryCacheEvictorListener of @stackra/actions bound with it, and its health indicator.
    const cache = { package: "@stackra/cache" } as unknown as StackraManifest;
    expect(manifestPackages(cache)).toEqual(["@stackra/actions", "@stackra/cache"]);
    // A package with no contribution adds nothing of its own.
    expect(manifestPackages({ package: "@stackra/x" } as unknown as StackraManifest)).toEqual([]);
  });

  it("lets transitiveRefusals name the cache's second layer in the same run", () => {
    const service = {
      ...BILLING_IR,
      packages: ["@stackra/app"],
      transitiveDependencies: {
        specifier: "catalog:stackra",
        packages: [
          { package: "@stackra/storage", requires: [] },
          // The actions' audit trail driver wires from the events package.
          { package: "@stackra/actions", requires: ["@stackra/events"] },
          { package: "@stackra/events", requires: [] },
          { package: "@stackra/console", requires: [] },
        ],
      },
    };
    // What a declared @stackra/cache would bring, as discovery reads it from the cache's manifest.
    const cacheRequires = manifestPackages({
      package: "@stackra/cache",
      commands: [{ class: "CacheClearCommand", file: "src/cache-clear.command.ts" }],
      drivers: [
        {
          key: "cache.Cache",
          classes: {
            storage: {
              class: "StorageCacheDriver",
              from: "@stackra/cache",
              deps: [{ class: { name: "Storage", from: "@stackra/storage" } }],
            },
          },
        },
      ],
    } as unknown as StackraManifest);
    expect(cacheRequires).toEqual([
      "@stackra/actions",
      "@stackra/cache",
      "@stackra/console",
      "@stackra/storage",
    ]);
    const ir = {
      ...service,
      transitiveDependencies: {
        ...service.transitiveDependencies,
        packages: [
          { package: "@stackra/cache", requires: cacheRequires },
          ...service.transitiveDependencies.packages,
        ],
      },
    };
    const errors = transitiveRefusals(ir, ["@stackra/cache", "@stackra/config"], CODE);
    expect(errors.at(-1)?.fix).toBe(
      [
        "add these to the dependencies in package.json:",
        '"@stackra/actions": "catalog:stackra",',
        '"@stackra/cache": "catalog:stackra",',
        '"@stackra/config": "catalog:stackra",',
        '"@stackra/console": "catalog:stackra",',
        '"@stackra/events": "catalog:stackra",',
        '"@stackra/storage": "catalog:stackra",',
      ].join("\n"),
    );
  });
});

describe("transitiveRefusals", () => {
  const ir = {
    ...BILLING_IR,
    packages: ["@stackra/identity"],
    transitiveDependencies: {
      specifier: "catalog:stackra",
      packages: [
        { package: "@stackra/config", requires: [] },
        { package: "@stackra/scope", requires: ["@stackra/entitlements", "@stackra/config"] },
        { package: "@stackra/storage", requires: ["@stackra/entitlements"] },
        { package: "@stackra/entitlements", requires: ["@stackra/scope"] },
      ],
    },
  };

  it("names the whole chain in one run, with every package as a line to paste", () => {
    const errors = transitiveRefusals(
      ir,
      ["@stackra/config", "@stackra/scope", "@stackra/storage"],
      CODE,
    );
    expect(errors.map((error) => error.subject)).toEqual(["@stackra/entitlements", "package.json"]);
    expect(errors.every((error) => error.code === CODE)).toBe(true);
    expect(errors[1]?.fix).toBe(
      [
        "add these to the dependencies in package.json:",
        '"@stackra/config": "catalog:stackra",',
        '"@stackra/entitlements": "catalog:stackra",',
        '"@stackra/scope": "catalog:stackra",',
        '"@stackra/storage": "catalog:stackra",',
      ].join("\n"),
    );
  });

  it("reaches a layer behind a package that is not itself imported, once, even in a cycle", () => {
    const errors = transitiveRefusals(ir, ["@stackra/scope"], CODE);
    expect(errors.map((error) => error.subject)).toEqual([
      "@stackra/config",
      "@stackra/entitlements",
      "package.json",
    ]);
  });

  it("skips a declared package, uses the member's specifier and reports nothing when nothing more is reached", () => {
    const declared = { ...ir, packages: ["@stackra/identity", "@stackra/entitlements"] };
    expect(transitiveRefusals(declared, ["@stackra/storage"], CODE)).toEqual([]);
    const pinned = {
      ...ir,
      transitiveDependencies: { ...ir.transitiveDependencies, specifier: "workspace:*" },
    };
    expect(transitiveRefusals(pinned, ["@stackra/storage"], CODE).at(-1)?.fix).toContain(
      '"@stackra/storage": "workspace:*",',
    );
    expect(transitiveRefusals(BILLING_IR, ["@stackra/storage"], CODE)).toEqual([]);
  });
});
