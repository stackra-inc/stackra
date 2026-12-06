/**
 * Stackra file contract:
 * Purpose: unit tests of `workerServiceSteps`: the export step, then the migrate step in the member folder with the
 *          direct URL passed by reference (`$<migrationsUrl>`, never a value), and no migrate step once the facts show
 *          the service has no database.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2 and 3); ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";
import { DIRECT_DATABASE_URL_VARIABLE } from "#core/constants/direct-database-url-variable.constant";
import { workerServiceSteps } from "#core/functions/worker-service-steps.function";
import type { DeployTarget } from "#core/types/deploy-target.type";

import { FACTS, SERVICE } from "./fixtures/worker-service.fixture";

const TARGET: DeployTarget = {
  id: "staging/services",
  environment: "staging",
  kind: "services",
  destination: "cloudflare-workers",
  settings: {},
  scope: {},
};

describe("workerServiceSteps", () => {
  it("exports the build, then migrates over the direct URL by reference", () => {
    expect(workerServiceSteps(TARGET, "example", "services/example", SERVICE)).toEqual([
      {
        command: "pnpm",
        args: [
          "exec",
          "stackra",
          "runway",
          "workers:export",
          "--env",
          "staging",
          "--member",
          "example",
        ],
      },
      {
        command: "pnpm",
        args: ["exec", "stackra", "db", "migrate", "--env", "staging"],
        cwd: "services/example",
        env: { [DIRECT_DATABASE_URL_VARIABLE]: "$STACKRA_DIRECT_DATABASE_URL" },
      },
    ]);
  });

  it("reads the member's own migrations secret and skips the migration of a service with no database", () => {
    const settings = WORKER_SERVICE_SETTINGS_SCHEMA.parse({
      migrationsUrl: "EXAMPLE_MIGRATOR_URL",
    });
    expect(workerServiceSteps(TARGET, "example", "services/example", settings)[1]?.env).toEqual({
      DATABASE_DIRECT_URL: "$EXAMPLE_MIGRATOR_URL",
    });
    expect(
      workerServiceSteps(TARGET, "example", "services/example", settings, {
        ...FACTS,
        database: undefined,
      }),
    ).toHaveLength(1);
  });
});
