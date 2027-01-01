/**
 * Stackra file contract:
 * Purpose: unit tests of `checkDestinations`: driven destinations and the npm and electron-release blocks pass; an
 *          undriven destination (helm, a dev server, a desktop electron-release) and an undriven target block
 *          (helm, aws-ecs) are each one issue at their path. `compose`, the self-hosted default of plan A42, is
 *          driven (STA-3273): it passes with its target block, `plannedDestinations` warns about nothing, and
 *          `providerFor` finds a compose provider while still refusing a set of providers without one.
 * Boundary: test only; plain root runway objects.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352; STA-2100; STA-3273.
 */
import { describe, expect, it } from "@stackra/testing";

import { PLANNED_DESTINATIONS } from "#core/constants/planned-destinations.constant";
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
            production: { destinations: { docs: "fumadocs", static: "static-site" } },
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
        targets: { helm: {}, "aws-ecs": {}, fumadocs: {}, "static-site": {} },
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

  it("passes the driven compose destination and its target block, with no planned-destination warning", () => {
    const selfHosted = root({
      environments: {
        staging: { destinations: { services: "compose" } },
        production: { destinations: { services: "compose", web: "cloudflare-workers" } },
      },
      targets: { compose: {} },
    });
    expect(checkDestinations(selfHosted)).toEqual([]);
    // compose left PLANNED_DESTINATIONS when its driver landed (STA-3273), so validate no longer warns about it.
    expect(PLANNED_DESTINATIONS).toEqual([]);
    expect(plannedDestinations(selfHosted)).toEqual([]);
    const target = deployTargets(selfHosted, RunwayEnvironment.Staging).find(
      ({ kind }) => kind === "services",
    );
    expect(target?.destination).toBe("compose");
    // A compose provider serves it; the guard still refuses a set of providers without one.
    expect(providerFor(target as DeployTarget, [new FakeProvider("compose")]).destination).toBe(
      "compose",
    );
    expect(() => providerFor(target as DeployTarget, [new FakeProvider("encore-cloud")])).toThrow(
      RunwayUnresolvedError,
    );
  });
});
