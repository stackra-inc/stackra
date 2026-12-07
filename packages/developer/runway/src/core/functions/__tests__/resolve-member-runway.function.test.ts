/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveMemberRunway` (plan items A42 and A55): a minimal service runway inherits, per
 *          environment, the root's `defaults.service` and its services destination, marked root or preset; the
 *          member's own values win and are marked member; a service's own `destinations.services` replaces the root's
 *          destination line in that environment only (ADR 0542 decision 2); an app takes `defaults.app` and no
 *          destination; the member document itself is not changed.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0296 (decision 1); plan A42, A55; ADR 0542 (decision 2).
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayValueSource } from "#core/enums/runway-value-source.enum";
import { resolveMemberRunway } from "#core/functions/resolve-member-runway.function";
import { resolveRootRunway } from "#core/functions/resolve-root-runway.function";

/** A short root: service and app defaults in dev, an explicit destination in staging, none in production. */
const ROOT = resolveRootRunway({
  version: 3,
  project: "shop",
  environments: {
    dev: {
      defaults: {
        service: { config: { queue: { driver: "memory" } } },
        app: { https: false },
      },
    },
    staging: {
      destinations: { services: "encore-cloud" },
      defaults: { service: { database: { poolBudget: 20 } } },
    },
    production: {},
  },
});

/** The source of the value at `path`. */
const sourceAt = (resolved: ReturnType<typeof resolveMemberRunway>, ...path: string[]) =>
  resolved.entries.find((entry) => entry.path.join("\u0000") === path.join("\u0000"))?.source;

describe("resolveMemberRunway", () => {
  it("gives a minimal service the root's defaults and destinations, marked by source", () => {
    const member = { version: 3, environments: {} };
    const resolved = resolveMemberRunway(ROOT, member, "service");
    expect(resolved.value).toEqual({
      version: 3,
      environments: {
        dev: { config: { queue: { driver: "memory" } } },
        staging: { destination: "encore-cloud", database: { poolBudget: 20 } },
        production: { destination: "compose" },
      },
    });
    expect(sourceAt(resolved, "version")).toBe(RunwayValueSource.Member);
    expect(sourceAt(resolved, "environments", "dev", "config", "queue", "driver")).toBe(
      RunwayValueSource.Root,
    );
    expect(sourceAt(resolved, "environments", "staging", "destination")).toBe(
      RunwayValueSource.Root,
    );
    expect(sourceAt(resolved, "environments", "production", "destination")).toBe(
      RunwayValueSource.Preset,
    );
    expect(member).toEqual({ version: 3, environments: {} });
  });

  it("lets the member's own values win", () => {
    const resolved = resolveMemberRunway(
      ROOT,
      {
        version: 3,
        secrets: ["PRICING_API_KEY"],
        environments: { staging: { database: { poolBudget: 40 } } },
      },
      "service",
    );
    expect(resolved.value).toMatchObject({
      secrets: ["PRICING_API_KEY"],
      environments: { staging: { destination: "encore-cloud", database: { poolBudget: 40 } } },
    });
    expect(sourceAt(resolved, "environments", "staging", "database", "poolBudget")).toBe(
      RunwayValueSource.Member,
    );
    expect(sourceAt(resolved, "secrets")).toBe(RunwayValueSource.Member);
  });

  it("lets a service send itself elsewhere in one environment, over the root's destination", () => {
    const member = {
      version: 3,
      environments: {
        staging: {
          destinations: { services: "cloudflare-workers" },
          config: { database: { driver: "hyperdrive" } },
        },
      },
    };
    const resolved = resolveMemberRunway(ROOT, member, "service");
    expect(resolved.value).toEqual({
      version: 3,
      environments: {
        dev: { config: { queue: { driver: "memory" } } },
        staging: {
          destination: "cloudflare-workers",
          database: { poolBudget: 20 },
          config: { database: { driver: "hyperdrive" } },
        },
        production: { destination: "compose" },
      },
    });
    expect(sourceAt(resolved, "environments", "staging", "destination")).toBe(
      RunwayValueSource.Member,
    );
    expect(sourceAt(resolved, "environments", "production", "destination")).toBe(
      RunwayValueSource.Preset,
    );
    expect(member.environments.staging.destinations).toEqual({ services: "cloudflare-workers" });
  });

  it("gives an app the app defaults and no destination", () => {
    const resolved = resolveMemberRunway(ROOT, { version: 3, environments: {} }, "app");
    expect(resolved.value).toEqual({ version: 3, environments: { dev: { https: false } } });
  });
});
