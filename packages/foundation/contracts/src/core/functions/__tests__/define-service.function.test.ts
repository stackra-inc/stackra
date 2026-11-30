/**
 * Stackra file contract:
 * Purpose: unit and type tests of `defineService`: it returns its argument unchanged, takes the template's service
 *          definitions and adopted Encore names (an adopted cache cluster only with its policy or declared elsewhere), and refuses an option a service does not have or a runner outside `MigrationRunner`.
 * Boundary: test only; imports the subject through its `#core` alias and the runner through @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0295 (decision 1); STA-2933; STA-2935.
 */
import { describe, expect, it } from "@stackra/testing";

import { ApiArea } from "#core/enums/api-area.enum";
import { MigrationRunner } from "#core/enums/migration-runner.enum";
import { Target } from "#core/enums/target.enum";
import { defineService } from "#core/functions/define-service.function";

describe("defineService", () => {
  it("returns the definition unchanged, as the template's commerce service writes it", () => {
    const definition = {
      area: ApiArea.App,
      health: { path: "/healthz", checks: ["pricing-provider"] },
      e2e: { seeds: ["catalogue.demo", "inventory.demo", "loyalty_kit.demo", "orders.demo"] },
      migrations: { runner: MigrationRunner.Auto },
    };
    expect(defineService(definition)).toBe(definition);
  });

  it("takes the Encore names a service adopts from an existing Encore app (STA-2933)", () => {
    const definition = defineService({
      area: ApiArea.App,
      encore: {
        service: "reports",
        database: "reports",
        paths: { prefix: "/reports" },
        topics: { "reports.digest.requested.v1": "report-digest-requested" },
        subscriptions: { "people.attendance.submitted.v1": "reports-attendance" },
        crons: { "reports.digest.send@1": "reports-digests" },
        keyspaces: { "reports.digest": "digest/:tenantId" },
        buckets: { "reports.exports": "account-exports" },
      },
    });
    expect(definition.encore?.database).toBe("reports");
    // @ts-expect-error -- a topic name is a string, not a list
    const wrong = defineService({ area: ApiArea.App, encore: { topics: { x: ["y"] } } });
    expect(wrong.area).toBe("app");
  });

  it("takes an adopted cache cluster only with its eviction policy or declared elsewhere (STA-2935)", () => {
    const app = ApiArea.App;
    const strictCluster = { name: "academorix-strict", evictionPolicy: "noeviction" } as const;
    const strict = defineService({ area: app, encore: { cluster: strictCluster } });
    const sharedCluster = { name: "academorix", declared: "elsewhere" } as const;
    const shared = defineService({ area: app, encore: { cluster: sharedCluster } });
    expect([strict.encore?.cluster?.name, shared.encore?.cluster?.name]).toEqual([
      "academorix-strict",
      "academorix",
    ]);
    const bareCluster = { name: "academorix" };
    // @ts-expect-error -- an adopted cluster states its eviction policy or that it is declared elsewhere
    const bare = defineService({ area: app, encore: { cluster: bareCluster } });
    // @ts-expect-error -- a bare name no longer adopts a cluster: its policy would be assumed
    const named = defineService({ area: app, encore: { cluster: "academorix" } });
    const evictAll = { name: "academorix", evictionPolicy: "evict-all" } as const;
    // @ts-expect-error -- "evict-all" is not a Redis eviction policy
    const policy = defineService({ area: app, encore: { cluster: evictAll } });
    expect([bare.area, named.area, policy.area]).toEqual(["app", "app", "app"]);
  });

  it("refuses an app option and an unknown runner", () => {
    // @ts-expect-error -- a service has no build targets
    const withTargets = defineService({ area: ApiArea.App, targets: [Target.Web] });
    // @ts-expect-error -- "encore" is not a MigrationRunner
    const encore = defineService({ area: ApiArea.App, migrations: { runner: "encore" } });
    expect([withTargets.area, encore.area]).toEqual(["app", "app"]);
  });
});
