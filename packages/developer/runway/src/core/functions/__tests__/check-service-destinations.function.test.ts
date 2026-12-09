/**
 * Stackra file contract:
 * Purpose: unit tests of the member destination checks (ADR 0542 decision 2): `checkServiceDestinations` passes a
 *          service's own `cloudflare-workers` line when the root's Workers members list it (by key or by path) and an
 *          own `encore-cloud` or driven `compose` line; it refuses a misspelt or non-service destination and a Workers
 *          line the root does not ship, each at its path; `plannedServiceDestinations` warns about nothing now that
 *          `compose` is driven (STA-3273), and
 *          `ownServiceDestinations` lists only the environments that write a line.
 * Boundary: test only; plain parsed-runway objects.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 2); ADR 0352 (decision 1); STA-3559.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkServiceDestinations } from "#core/functions/check-service-destinations.function";
import { ownServiceDestinations } from "#core/functions/own-service-destinations.function";
import { plannedServiceDestinations } from "#core/functions/planned-service-destinations.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { ServiceRunway } from "#core/types/service-runway.type";

const root = (value: Record<string, unknown>) => value as unknown as RootRunway;
const service = (value: Record<string, unknown>) => value as unknown as ServiceRunway;

/** The member every case checks. */
const IDENTITY = { key: "identity", path: "services/identity" };

/** A service runway whose environments name these own destinations. */
const sending = (destinations: Record<string, string>) =>
  service({
    version: 3,
    environments: Object.fromEntries(
      Object.entries(destinations).map(([environment, services]) => [
        environment,
        { destinations: { services } },
      ]),
    ),
  });

describe("checkServiceDestinations", () => {
  it("passes a Workers line the root ships, by key or by path, and the other service destinations", () => {
    const byKey = root({ targets: { "cloudflare-workers": { members: { identity: {} } } } });
    const byPath = root({
      targets: { "cloudflare-workers": { members: { id: { path: "services/identity" } } } },
    });
    const own = sending({
      staging: "cloudflare-workers",
      production: "encore-cloud",
      preview: "compose",
    });
    expect(checkServiceDestinations(byKey, own, IDENTITY)).toEqual([]);
    expect(checkServiceDestinations(byPath, own, IDENTITY)).toEqual([]);
    expect(checkServiceDestinations(root({}), service({ version: 3 }), IDENTITY)).toEqual([]);
  });

  it("refuses a misspelt or non-service destination at its path", () => {
    const issues = checkServiceDestinations(
      root({}),
      sending({ staging: "cloudfare-workers", production: "eas", preview: "helm" }),
      IDENTITY,
    );
    expect(issues.map(({ path }) => path)).toEqual([
      "environments.staging.destinations.services",
      "environments.production.destinations.services",
      "environments.preview.destinations.services",
    ]);
    expect(issues[0]?.message).toContain("No driver ships services to cloudfare-workers");
    // Workers for Platforms ships services too (ADR 0542, amendment of 2026-12-08).
    expect(issues[0]?.message).toContain(
      "encore-cloud, cloudflare-workers, cloudflare-wfp, compose",
    );
  });

  it("refuses a Workers line the root's Workers members do not ship", () => {
    const issues = checkServiceDestinations(
      root({
        targets: { "cloudflare-workers": { members: { tenancy: { path: "services/tenancy" } } } },
      }),
      sending({ staging: "cloudflare-workers" }),
      IDENTITY,
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]?.path).toBe("environments.staging.destinations.services");
    expect(issues[0]?.message).toContain("targets.cloudflare-workers.members has no entry for it");
    expect(
      checkServiceDestinations(root({}), sending({ production: "cloudflare-workers" }), IDENTITY),
    ).toHaveLength(1);
  });
});

describe("plannedServiceDestinations", () => {
  it("warns about no own line once compose is driven (STA-3273)", () => {
    // `PLANNED_DESTINATIONS` is empty: an own compose line is a driven destination, not a planned one.
    const warnings = plannedServiceDestinations(
      sending({ staging: "compose", production: "cloudflare-workers" }),
    );
    expect(warnings).toEqual([]);
  });
});

describe("ownServiceDestinations", () => {
  it("lists only the environments that write their own line", () => {
    expect(
      ownServiceDestinations(
        service({
          version: 3,
          environments: {
            dev: { config: {} },
            staging: { destinations: { services: "cloudflare-workers" } },
          },
        }),
      ),
    ).toEqual([["staging", "cloudflare-workers"]]);
  });
});
