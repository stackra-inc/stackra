/**
 * Stackra file contract:
 * Purpose: the shared fixtures of the Workers service tests: the facts of the template's example service (the shared
 *          JSON fixture, parsed), its parsed `service` settings with every id named, and the job environment holding
 *          those ids.
 * Boundary: test only; data, no I/O beyond reading the JSON fixture once.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 2).
 */
import { readFileSync } from "node:fs";

import { WORKER_BUILD_FACTS_SCHEMA } from "#core/constants/worker-build-facts-schema.constant";
import { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerServiceSettings } from "#core/types/worker-service-settings.type";

/** The facts of the example service: queues, crons, two Durable Objects, Hyperdrive, R2, KV and two secrets. */
export const FACTS: WorkerBuildFacts = WORKER_BUILD_FACTS_SCHEMA.parse(
  JSON.parse(
    readFileSync(
      new URL(
        "../../../constants/__tests__/fixtures/worker-build-facts.fixture.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ),
);

/** The example member's `service` block, as runway.yaml would write it. */
export const SERVICE_INPUT = {
  hyperdrive: { id: "EXAMPLE_HYPERDRIVE_ID" },
  buckets: { FILES: "EXAMPLE_FILES_BUCKET" },
  kv: { CACHE: "EXAMPLE_CACHE_KV_ID" },
} as const;

/** The parsed `service` block, with its defaults. */
export const SERVICE: WorkerServiceSettings = WORKER_SERVICE_SETTINGS_SCHEMA.parse(SERVICE_INPUT);

/** The deploy job's environment holding every id the service block names. */
export const SERVICE_ENV: Readonly<Record<string, string>> = {
  EXAMPLE_HYPERDRIVE_ID: "0123456789abcdef0123456789abcdef",
  EXAMPLE_FILES_BUCKET: "acme-example-files",
  EXAMPLE_CACHE_KV_ID: "fedcba9876543210fedcba9876543210",
};
