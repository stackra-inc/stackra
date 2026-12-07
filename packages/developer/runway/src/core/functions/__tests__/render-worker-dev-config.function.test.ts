/**
 * Stackra file contract:
 * Purpose: unit tests of `renderWorkerDevConfig`: the local dev config keeps every field of the build config, adds the
 *          developer-machine vars, the Hyperdrive binding with its stand-in id, a local consumer for each consumed
 *          queue only, local KV namespaces and R2 buckets named after their bindings, and never a URL, an id from the
 *          environment or a secret; a service with no database, queue, KV or bucket gets no such block.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1, 3, 4 and 11); STA-3294 (Q10).
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_DEV_SETTINGS } from "#core/constants/worker-dev-settings.constant";
import { renderWorkerBuildConfig } from "#core/functions/render-worker-build-config.function";
import { renderWorkerDevConfig } from "#core/functions/render-worker-dev-config.function";

import { FACTS, SERVICE } from "./fixtures/worker-service.fixture";

/** The build config the dev export writes for the example service. */
const BUILD = renderWorkerBuildConfig(FACTS, {
  name: "example-dev",
  compatibilityDate: "2026-10-06",
  main: "../entry/worker.ts",
  service: SERVICE,
  environment: "dev",
});

describe("renderWorkerDevConfig", () => {
  it("binds what a local run needs on top of the build config", () => {
    const config = renderWorkerDevConfig(BUILD, FACTS);
    // Everything the export wrote stays: name, entry, compatibility, Durable Objects, crons, version metadata.
    for (const key of [
      "name",
      "main",
      "compatibility_date",
      "compatibility_flags",
      "durable_objects",
      "migrations",
      "triggers",
      "version_metadata",
    ])
      expect(config[key]).toEqual(BUILD[key]);
    expect(config["vars"]).toEqual({
      STACKRA_WORKER_PLATFORM: "local",
      STACKRA_ENVIRONMENT: "dev",
    });
    expect(config["hyperdrive"]).toEqual([
      { binding: "HYPERDRIVE", id: WORKER_DEV_SETTINGS.hyperdriveId },
    ]);
    expect(config["queues"]).toEqual({
      producers: [
        { binding: "QUEUE_DEFAULT", queue: "dev-default" },
        { binding: "QUEUE_EVENTS", queue: "dev-events" },
        { binding: "QUEUE_BILLING_EVENTS", queue: "dev-billing-events" },
      ],
      // Only the queues the Worker consumes get a local consumer; billing-events is another service's to consume.
      consumers: [
        { queue: "dev-default", max_batch_size: 10, max_batch_timeout: 1, max_retries: 3 },
        { queue: "dev-events", max_batch_size: 10, max_batch_timeout: 1, max_retries: 3 },
      ],
    });
    expect(config["kv_namespaces"]).toEqual([{ binding: "CACHE", id: "CACHE" }]);
    expect(config["r2_buckets"]).toEqual([{ binding: "FILES", bucket_name: "example-files" }]);
  });

  it("writes no address, environment id or secret into the file", () => {
    const text = JSON.stringify(renderWorkerDevConfig(BUILD, FACTS));
    expect(text).not.toMatch(/postgres(?:ql)?:\/\//);
    expect(text).not.toContain("EXAMPLE_HYPERDRIVE_ID");
    expect(text).not.toContain("NOTES_API_KEY");
  });

  it("adds no block a service does not use", () => {
    // The example's facts without a database, queues, KV or buckets.
    const { database, ...rest } = FACTS;
    expect(database).toBeDefined();
    const bare = { ...rest, queues: [], kv: [], buckets: [] };
    const build = renderWorkerBuildConfig(bare, {
      name: "example-dev",
      compatibilityDate: "2026-10-06",
      main: "../entry/worker.ts",
      service: SERVICE,
      environment: "dev",
    });
    const config = renderWorkerDevConfig(build, bare);
    for (const key of ["hyperdrive", "queues", "kv_namespaces", "r2_buckets"])
      expect(config).not.toHaveProperty(key);
    expect(config["vars"]).toEqual(WORKER_DEV_SETTINGS.vars);
  });
});
