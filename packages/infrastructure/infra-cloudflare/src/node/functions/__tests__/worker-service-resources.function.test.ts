/**
 * Stackra file contract:
 * Purpose: unit tests of `workerServiceResources`: a queue per produced queue and a dead letter queue per consumed one,
 *          with the settings' prefix (each environment's own by default) and suffix; the Hyperdrive configuration from the origin with its password read
 *          by `ref:` as a secret; the Secrets Store names passed through; and a database with no origin or a literal
 *          password refused.
 * Boundary: test only; Pulumi under mocks, so no provider or cloud call.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 3, 4 and 8); ADR 0171.
 */
import { WORKER_SERVICE_SETTINGS_SCHEMA } from "@stackra/runway";
import type { WorkerBuildFacts } from "@stackra/runway";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { workerServiceResources } from "#node/functions/worker-service-resources.function";
import {
  inputsByName,
  mockPulumi,
  settled,
  type DeclaredResource,
} from "#node/functions/__tests__/fixtures/pulumi-mocks.fixture";

/** The facts of a service with a consumed and a produce-only queue and a database. */
const FACTS = {
  version: 1,
  member: "example",
  main: ".stackra/entry/worker.ts",
  compatibilityFlags: ["nodejs_compat"],
  queues: [
    { name: "default", binding: "QUEUE_DEFAULT", consume: true, carries: "jobs" },
    { name: "billing-events", binding: "QUEUE_BILLING_EVENTS", consume: false, carries: "events" },
  ],
  crons: [],
  durableObjects: [],
  database: { binding: "HYPERDRIVE", migrations: ".stackra/migrations" },
  buckets: [],
  kv: [],
  secrets: ["NOTES_API_KEY"],
  probes: { health: "/healthz", ready: "/readyz" },
  versionProof: {
    binding: "CF_VERSION_METADATA",
    header: "x-stackra-version",
    route: "/-/version",
  },
} satisfies WorkerBuildFacts;

const SERVICE = WORKER_SERVICE_SETTINGS_SCHEMA.parse({
  hyperdrive: { id: "EXAMPLE_HYPERDRIVE_ID" },
  queues: { namePrefix: "acme-staging-" },
  secretsStore: { storeId: "ACME_STORE_ID", secrets: { NOTES_API_KEY: "notes-api-key" } },
});

const ORIGIN = {
  host: "db.acme.internal",
  database: "acme",
  user: "stackra_app",
  password: "ref:database.staging.password",
};

let declared: DeclaredResource[];

beforeEach(async () => {
  declared = await mockPulumi({
    "infra:database": JSON.stringify({ staging: { password: "canary-db-password" } }),
  });
});

describe("workerServiceResources", () => {
  it("declares the queues, the dead letter queues and the Hyperdrive configuration from the facts", async () => {
    const resources = workerServiceResources({
      accountId: "acc-1",
      environment: "staging",
      facts: FACTS,
      service: SERVICE,
      origin: ORIGIN,
    });
    await settled(resources);
    expect(inputsByName(declared, "cloudflare:index/queue:Queue")).toEqual({
      "queue-example-staging-default": { accountId: "acc-1", queueName: "acme-staging-default" },
      "queue-example-staging-default-dead": {
        accountId: "acc-1",
        queueName: "acme-staging-default-dlq",
      },
      "queue-example-staging-billing-events": {
        accountId: "acc-1",
        queueName: "acme-staging-billing-events",
      },
    });
    const hyperdrive = inputsByName(declared, "cloudflare:index/hyperdriveConfig:HyperdriveConfig")[
      "hyperdrive-example-staging"
    ];
    expect(hyperdrive).toMatchObject({
      accountId: "acc-1",
      name: "example-staging",
      origin: {
        scheme: "postgres",
        host: "db.acme.internal",
        port: 5432,
        database: "acme",
        user: "stackra_app",
      },
      // caching off: a cached read keyed by query text could answer another tenant's rows
      caching: { disabled: true },
    });
    expect(resources.storeSecrets).toEqual({ NOTES_API_KEY: "notes-api-key" });
  });

  it("names each environment's queues by default, as the deploy binds them", async () => {
    const resources = workerServiceResources({
      accountId: "acc-1",
      environment: "production",
      facts: FACTS,
      service: WORKER_SERVICE_SETTINGS_SCHEMA.parse({
        hyperdrive: { id: "EXAMPLE_HYPERDRIVE_ID" },
      }),
      origin: ORIGIN,
    });
    await settled(resources);
    expect(Object.keys(resources.queues)).toEqual([
      "production-default",
      "production-billing-events",
    ]);
    expect(Object.keys(resources.deadLetterQueues)).toEqual(["production-default-dlq"]);
  });

  it("refuses a database with no origin and a literal password", () => {
    expect(() =>
      workerServiceResources({
        accountId: "acc-1",
        environment: "staging",
        facts: FACTS,
        service: SERVICE,
      }),
    ).toThrow(/give workerServiceResources its origin/);
    expect(() =>
      workerServiceResources({
        accountId: "acc-1",
        environment: "staging",
        facts: FACTS,
        service: SERVICE,
        origin: { ...ORIGIN, password: "hunter2" },
      }),
    ).toThrow(/never a literal/);
  });
});
