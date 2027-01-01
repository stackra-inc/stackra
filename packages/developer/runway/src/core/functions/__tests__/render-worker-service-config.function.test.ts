/**
 * Stackra file contract:
 * Purpose: unit tests of `renderWorkerServiceConfig`: one config holds the name, the bindings and the operational
 *          settings; the compatibility flags are the union of the bundle's and runway.yaml's; `main` is the given
 *          relative path; a placement set in both homes is refused.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 2); ADR 0519.
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { renderWorkerServiceConfig } from "#core/functions/render-worker-service-config.function";

import { FACTS, SERVICE, SERVICE_ENV, SERVICE_INPUT } from "./fixtures/worker-service.fixture";

describe("renderWorkerServiceConfig", () => {
  it("renders the name, the bindings and the operational settings into one config", () => {
    const config = renderWorkerServiceConfig(
      FACTS,
      SERVICE,
      {
        compatibilityDate: "2026-10-06",
        compatibilityFlags: ["nodejs_compat", "no_handle_cross_request_promise_resolution"],
        workersDev: false,
        customDomains: ["api.acme.example.com"],
        placement: { mode: "smart" },
      },
      SERVICE_ENV,
      {
        name: "example-staging",
        member: "example",
        environment: "staging",
        main: "../entry/worker.ts",
      },
    );
    expect(config).toMatchObject({
      name: "example-staging",
      main: "../entry/worker.ts",
      keep_names: true,
      compatibility_date: "2026-10-06",
      compatibility_flags: ["nodejs_compat", "no_handle_cross_request_promise_resolution"],
      workers_dev: false,
      routes: [{ pattern: "api.acme.example.com", custom_domain: true }],
      placement: { mode: "smart" },
      hyperdrive: [{ binding: "HYPERDRIVE", id: SERVICE_ENV["EXAMPLE_HYPERDRIVE_ID"] }],
      version_metadata: { binding: "CF_VERSION_METADATA" },
    });
  });

  it("refuses a placement set in both the member and its service block", () => {
    const service = WORKER_SERVICE_SETTINGS_SCHEMA.parse({
      ...SERVICE_INPUT,
      placement: { region: "aws:eu-central-1" },
    });
    expect(() =>
      renderWorkerServiceConfig(FACTS, service, { placement: { mode: "smart" } }, SERVICE_ENV, {
        name: "example-staging",
        member: "example",
        environment: "staging",
      }),
    ).toThrow(RunwayInvalidError);
  });
});
