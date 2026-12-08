/**
 * Stackra file contract:
 * Purpose: unit tests of `checkDestinations`: driven destinations and the npm and electron-release blocks pass; an
 *          undriven destination (helm, a dev server, a desktop electron-release) and an undriven target block
 *          (helm, aws-ecs) are each one issue at their path. A planned destination (`compose`, the self-hosted
 *          default of plan A42) is not refused but warned about by `plannedDestinations`, and `providerFor` still
 *          refuses to deploy to it, so no deploy guard is loosened.
 * Boundary: test only; plain root runway objects.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352; STA-2100.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { FakeProvider } from "#core/functions/__tests__/fixtures/fake-provider.fixture";
import { checkDestinations } from "#core/functions/check-destinations.function";
import { deployTargets } from "#core/functions/deploy-targets.function";
import { plannedDestinations } from "#core/functions/planned-destinations.function";
import { providerFor } from "#core/functions/provider-for.function";
import type { DeployTarget } from "#core/types/deploy-target.type";
import type { RootRunway } from "#core/types/root-runway.type";

const root = (value: Record<string, unknown>) => value as unknown as RootRunway;

describe("checkDestinations", () => {
  it("passes driven destinations and the npm and electron-release blocks", () => {
    expect(
      checkDestinations(
        root({
          environments: {
            staging: {
              destinations: { services: "encore-cloud", web: "cloudflare-workers", mobile: "eas" },
            },
            production: { destinations: { docs: "mintlify" } },
            preview: { destinations: { services: "cloudflare-wfp" } },
          },
          targets: {
            "encore-cloud": {},
            "cloudflare-wfp": {},
            npm: {},
            "electron-release": { feed: {} },
          },
        }),
      ),
    ).toEqual([]);
  });

  it("names every undriven destination and target block at its path", () => {
    const issues = checkDestinations(
      root({
        environments: {
          dev: { destinations: { services: "helm", web: "vite-dev" } },
          staging: { destinations: { desktop: "electron-release", services: "encore-cloud" } },
        },
        targets: { helm: {}, "aws-ecs": {}, mintlify: {} },
      }),
    );
    expect(issues.map(({ path }) => path)).toEqual([
      "environments.dev.destinations.services",
      "environments.dev.destinations.web",
      "environments.staging.destinations.desktop",
      "targets.helm",
      "targets.aws-ecs",
    ]);
    expect(issues[0]?.message).toContain("No driver ships to helm");
  });

  it("warns about the planned compose destination instead of refusing it, and no provider deploys it", () => {
    const selfHosted = root({
      environments: {
        staging: { destinations: { services: "compose" } },
        production: { destinations: { services: "compose", web: "cloudflare-workers" } },
      },
    });
    expect(checkDestinations(selfHosted)).toEqual([]);
    expect(plannedDestinations(selfHosted).map(({ path }) => path)).toEqual([
      "environments.staging.destinations.services",
      "environments.production.destinations.services",
    ]);
    expect(plannedDestinations(selfHosted)[0]?.message).toContain("refuses this environment");
    // The deploy guard is unchanged: a compose target has no provider until its driver ships.
    const target = deployTargets(selfHosted, RunwayEnvironment.Staging).find(
      ({ kind }) => kind === "services",
    );
    expect(target?.destination).toBe("compose");
    expect(() => providerFor(target as DeployTarget, [new FakeProvider("encore-cloud")])).toThrow(
      RunwayUnresolvedError,
    );
  });
});
