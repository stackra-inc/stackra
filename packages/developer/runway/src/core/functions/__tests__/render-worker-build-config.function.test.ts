/**
 * Stackra file contract:
 * Purpose: unit tests of `renderWorkerBuildConfig`: the id-free build config carries the name, entry, compatibility
 *          date and flags, the Durable Objects with their migrations, the queue producers prefixed for the environment
 *          (as the deploy names them), the unique crons and
 *          the version metadata binding, and no Hyperdrive, KV, R2 or Secrets Store block.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1 and 11).
 */
import { describe, expect, it } from "@stackra/testing";

import { renderWorkerBuildConfig } from "#core/functions/render-worker-build-config.function";

import { FACTS, SERVICE } from "./fixtures/worker-service.fixture";

describe("renderWorkerBuildConfig", () => {
  it("renders an id-free config a local bundle and Miniflare can start from", () => {
    const config = renderWorkerBuildConfig(FACTS, {
      name: "example-staging",
      compatibilityDate: "2026-10-06",
      main: "../entry/worker.ts",
      service: SERVICE,
      environment: "staging",
    });
    expect(config).toEqual({
      name: "example-staging",
      main: "../entry/worker.ts",
      keep_names: true,
      compatibility_date: "2026-10-06",
      compatibility_flags: ["nodejs_compat"],
      durable_objects: {
        bindings: [
          { name: "LOCKS", class_name: "LockObject" },
          { name: "REALTIME_ROOMS", class_name: "RealtimeRoomObject" },
        ],
      },
      migrations: [
        { tag: "LockObject-v1", new_sqlite_classes: ["LockObject"] },
        { tag: "RealtimeRoomObject-v1", new_sqlite_classes: ["RealtimeRoomObject"] },
      ],
      queues: {
        producers: [
          // The names the staging deploy binds (`{environment}-` by default), so a local run matches it.
          { binding: "QUEUE_DEFAULT", queue: "staging-default" },
          { binding: "QUEUE_EVENTS", queue: "staging-events" },
          { binding: "QUEUE_BILLING_EVENTS", queue: "staging-billing-events" },
        ],
      },
      triggers: { crons: ["* * * * *"] },
      version_metadata: { binding: "CF_VERSION_METADATA" },
    });
    expect(Object.keys(config)).not.toContain("hyperdrive");
  });
});
