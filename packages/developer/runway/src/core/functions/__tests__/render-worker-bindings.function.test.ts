/**
 * Stackra file contract:
 * Purpose: unit tests of `renderWorkerBindings`: every block is rendered from gen's facts and the `service` settings
 *          (Hyperdrive, queue producers and consumers with limits, per-queue overrides and dead letter queues, each
 *          environment's own queue names, R2, KV,
 *          Durable Objects with one migration per class, unique crons, the Secrets Store, version metadata and
 *          placement), each environment's own Secrets Store names (STA-3796); an unset or malformed id refuses
 *          naming its env var and never its value; a `perQueue` or Secrets Store entry naming nothing is refused;
 *          and the blocks never clash with `renderWranglerConfig`.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2, 3 and 4); ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { renderWorkerBindings } from "#core/functions/render-worker-bindings.function";
import { renderWranglerConfig } from "#core/functions/render-wrangler-config.function";

import { FACTS, SERVICE, SERVICE_ENV, SERVICE_INPUT } from "./fixtures/worker-service.fixture";

/** The options of a staging render: the default queue name prefix is `{environment}-`. */
const STAGING = { environment: "staging" } as const;

/** The refusal `work` throws, or a failure when it throws none. */
function refusal(work: () => unknown): RunwayInvalidError {
  try {
    work();
  } catch (error) {
    if (error instanceof RunwayInvalidError) return error;
    throw error;
  }
  throw new Error("expected a RunwayInvalidError");
}

describe("renderWorkerBindings", () => {
  it("renders every block from the facts and the settings", () => {
    expect(renderWorkerBindings(FACTS, SERVICE, SERVICE_ENV, STAGING)).toEqual({
      main: ".stackra/entry/worker.ts",
      compatibility_flags: ["nodejs_compat"],
      hyperdrive: [{ binding: "HYPERDRIVE", id: "0123456789abcdef0123456789abcdef" }],
      queues: {
        producers: [
          { binding: "QUEUE_DEFAULT", queue: "staging-default" },
          { binding: "QUEUE_EVENTS", queue: "staging-events" },
          { binding: "QUEUE_BILLING_EVENTS", queue: "staging-billing-events" },
        ],
        consumers: [
          {
            queue: "staging-default",
            max_batch_size: 10,
            max_batch_timeout: 5,
            max_retries: 3,
            retry_delay: 30,
            dead_letter_queue: "staging-default-dlq",
          },
          {
            queue: "staging-events",
            max_batch_size: 10,
            max_batch_timeout: 5,
            max_retries: 3,
            retry_delay: 30,
            dead_letter_queue: "staging-events-dlq",
          },
        ],
      },
      r2_buckets: [{ binding: "FILES", bucket_name: "acme-example-files" }],
      kv_namespaces: [{ binding: "CACHE", id: "fedcba9876543210fedcba9876543210" }],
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
      // Two actions on one expression are one trigger.
      triggers: { crons: ["* * * * *"] },
      version_metadata: { binding: "CF_VERSION_METADATA" },
    });
  });

  it("applies the name prefix, the consumer limits for all queues, then per queue", () => {
    const settings = WORKER_SERVICE_SETTINGS_SCHEMA.parse({
      ...SERVICE_INPUT,
      queues: {
        namePrefix: "acme-staging-",
        deadLetterSuffix: "-dead",
        consumer: { maxBatchSize: 50, maxConcurrency: 4 },
        perQueue: { events: { maxRetries: 10, maxConcurrency: 1 } },
      },
      placement: { region: "aws:eu-central-1" },
    });
    const blocks = renderWorkerBindings(FACTS, settings, SERVICE_ENV);
    expect(blocks.queues?.producers.map((row) => row.queue)).toEqual([
      "acme-staging-default",
      "acme-staging-events",
      "acme-staging-billing-events",
    ]);
    expect(blocks.queues?.consumers).toEqual([
      {
        queue: "acme-staging-default",
        max_batch_size: 50,
        max_batch_timeout: 5,
        max_retries: 3,
        max_concurrency: 4,
        retry_delay: 30,
        dead_letter_queue: "acme-staging-default-dead",
      },
      {
        queue: "acme-staging-events",
        max_batch_size: 50,
        max_batch_timeout: 5,
        max_retries: 10,
        max_concurrency: 1,
        retry_delay: 30,
        dead_letter_queue: "acme-staging-events-dead",
      },
    ]);
    expect(blocks.placement).toEqual({ region: "aws:eu-central-1" });
  });

  it("gives each environment its own queues, and refuses queue names with no environment", () => {
    const production = renderWorkerBindings(FACTS, SERVICE, SERVICE_ENV, {
      environment: "production",
    });
    expect(production.queues?.producers.map((row) => row.queue)).toEqual([
      "production-default",
      "production-events",
      "production-billing-events",
    ]);
    expect(production.queues?.consumers.map((row) => row.dead_letter_queue)).toEqual([
      "production-default-dlq",
      "production-events-dlq",
    ]);
    // A fixed prefix around the environment renders too.
    const prefixed = renderWorkerBindings(
      FACTS,
      WORKER_SERVICE_SETTINGS_SCHEMA.parse({
        ...SERVICE_INPUT,
        queues: { namePrefix: "acme-{environment}-" },
      }),
      SERVICE_ENV,
      STAGING,
    );
    expect(prefixed.queues?.producers[0]?.queue).toBe("acme-staging-default");
    // Without an environment, staging and production would bind one queue: refused with the setting's path.
    const missing = refusal(() => renderWorkerBindings(FACTS, SERVICE, SERVICE_ENV));
    expect(missing.issues.map((issue) => issue.path)).toEqual([
      "targets.cloudflare-workers.members.example.service.queues.namePrefix",
    ]);
    // An environment key Cloudflare would refuse in a queue name (`_`) is refused before any command.
    const underscored = refusal(() =>
      renderWorkerBindings(FACTS, SERVICE, SERVICE_ENV, { environment: "load_test" }),
    );
    expect(underscored.message).toContain("load_test-");
  });

  it("renders the Secrets Store block for the secrets the settings move there", () => {
    const settings = WORKER_SERVICE_SETTINGS_SCHEMA.parse({
      ...SERVICE_INPUT,
      secretsStore: {
        storeId: "EXAMPLE_SECRETS_STORE_ID",
        secrets: { NOTES_API_KEY: "notes_api_key" },
      },
    });
    const blocks = renderWorkerBindings(
      FACTS,
      settings,
      { ...SERVICE_ENV, EXAMPLE_SECRETS_STORE_ID: "aaaabbbbccccddddeeeeffff00001111" },
      STAGING,
    );
    expect(blocks.secrets_store_secrets).toEqual([
      {
        binding: "NOTES_API_KEY",
        store_id: "aaaabbbbccccddddeeeeffff00001111",
        secret_name: "notes_api_key",
      },
    ]);
  });

  /** STA-3796: one member block, each environment's own store names (a placeholder, then an override). */
  it("renders each environment's own Secrets Store names", () => {
    const settings = WORKER_SERVICE_SETTINGS_SCHEMA.parse({
      ...SERVICE_INPUT,
      secretsStore: {
        storeId: "EXAMPLE_SECRETS_STORE_ID",
        secrets: { NOTES_API_KEY: "notes_{environment}_api_key" },
        environments: { production: { secrets: { NOTES_API_KEY: "notes_live_api_key" } } },
      },
    });
    const env = { ...SERVICE_ENV, EXAMPLE_SECRETS_STORE_ID: "aaaabbbbccccddddeeeeffff00001111" };
    const names = (environment: string) =>
      renderWorkerBindings(FACTS, settings, env, { environment }).secrets_store_secrets?.map(
        (secret) => secret.secret_name,
      );
    expect(names("staging")).toEqual(["notes_staging_api_key"]);
    expect(names("production")).toEqual(["notes_live_api_key"]);
    // No environment: the placeholder cannot render, and the refusal names the setting.
    const missing = refusal(() => renderWorkerBindings(FACTS, settings, env));
    expect(missing.issues.map((issue) => issue.path)).toContain(
      "targets.cloudflare-workers.members.example.service.secretsStore.secrets.NOTES_API_KEY",
    );
  });

  /** The store's name rule is the schema's (STA-3698): a trailing dot or an upper-case letter never reaches a deploy. */
  it("refuses a Secrets Store name with a trailing dot or an upper-case letter", () => {
    const parsed = WORKER_SERVICE_SETTINGS_SCHEMA.safeParse({
      ...SERVICE_INPUT,
      secretsStore: {
        storeId: "EXAMPLE_SECRETS_STORE_ID",
        secrets: { NOTES_API_KEY: "notes_api_key.", OTHER_KEY: "Other_Key" },
      },
    });
    expect(parsed.success).toBe(false);
    const paths = parsed.error?.issues.map((issue) => issue.path.join(".")) ?? [];
    expect(paths).toEqual(["secretsStore.secrets.NOTES_API_KEY", "secretsStore.secrets.OTHER_KEY"]);
    expect(parsed.error?.issues[0]?.message).toContain("^[a-z0-9_]+$");
  });

  it("refuses every unset or malformed id together, naming the variable and never the value", () => {
    const error = refusal(() =>
      renderWorkerBindings(
        FACTS,
        SERVICE,
        {
          EXAMPLE_HYPERDRIVE_ID: '"}, "x": "', // would break out of the JSON string
          EXAMPLE_FILES_BUCKET: "Not_A_Bucket",
        },
        STAGING,
      ),
    );
    expect(error.issues.map((issue) => issue.path)).toEqual([
      "targets.cloudflare-workers.members.example.service.hyperdrive.id",
      "targets.cloudflare-workers.members.example.service.buckets.FILES",
      "targets.cloudflare-workers.members.example.service.kv.CACHE",
    ]);
    expect(error.message).toContain("EXAMPLE_HYPERDRIVE_ID");
    expect(error.message).toContain("Set EXAMPLE_CACHE_KV_ID");
    expect(error.message).not.toContain('"x"');
    expect(error.message).not.toContain("Not_A_Bucket");
  });

  it("refuses a database with no Hyperdrive setting and a binding with no env var", () => {
    const settings = WORKER_SERVICE_SETTINGS_SCHEMA.parse({});
    const error = refusal(() => renderWorkerBindings(FACTS, settings, SERVICE_ENV, STAGING));
    expect(error.issues.map((issue) => issue.path)).toEqual([
      "targets.cloudflare-workers.members.example.service.hyperdrive.id",
      "targets.cloudflare-workers.members.example.service.buckets.FILES",
      "targets.cloudflare-workers.members.example.service.kv.CACHE",
    ]);
  });

  it("refuses a perQueue entry, a Secrets Store secret and a queue name that name nothing valid", () => {
    const settings = WORKER_SERVICE_SETTINGS_SCHEMA.parse({
      ...SERVICE_INPUT,
      queues: { perQueue: { evnets: { maxRetries: 1 } }, namePrefix: `${"a".repeat(60)}-` },
      secretsStore: { storeId: "EXAMPLE_SECRETS_STORE_ID", secrets: { UNKNOWN_SECRET: "x" } },
    });
    const error = refusal(() =>
      renderWorkerBindings(FACTS, settings, {
        ...SERVICE_ENV,
        EXAMPLE_SECRETS_STORE_ID: "aaaabbbbccccddddeeeeffff00001111",
      }),
    );
    const paths = error.issues.map((issue) => issue.path);
    expect(paths).toContain(
      "targets.cloudflare-workers.members.example.service.queues.perQueue.evnets",
    );
    expect(paths).toContain("targets.cloudflare-workers.members.example.service.queues.namePrefix");
    expect(paths).toContain(
      "targets.cloudflare-workers.members.example.service.secretsStore.secrets.UNKNOWN_SECRET",
    );
  });

  it("orders the migrations from the live classes and refuses a dropped live class", () => {
    const blocks = renderWorkerBindings(FACTS, SERVICE, SERVICE_ENV, {
      ...STAGING,
      live: { tag: "RealtimeRoomObject-v1", classes: ["RealtimeRoomObject"] },
    });
    expect(blocks.migrations?.map((migration) => migration.tag)).toEqual([
      "RealtimeRoomObject-v1",
      "LockObject-v1",
    ]);
    const error = refusal(() =>
      renderWorkerBindings(FACTS, SERVICE, SERVICE_ENV, {
        ...STAGING,
        live: { tag: "CacheObject-v1", classes: ["CacheObject", "LockObject"] },
      }),
    );
    expect(error.message).toContain("CacheObject is live but no longer selected");
  });

  it("renders nothing for what the service does not use, and writes the empty trigger list", () => {
    const blocks = renderWorkerBindings(
      {
        ...FACTS,
        queues: [],
        crons: [],
        durableObjects: [],
        buckets: [],
        kv: [],
        database: undefined,
      },
      WORKER_SERVICE_SETTINGS_SCHEMA.parse({}),
      {},
    );
    expect(blocks).toEqual({
      main: ".stackra/entry/worker.ts",
      compatibility_flags: ["nodejs_compat"],
      triggers: { crons: [] },
      version_metadata: { binding: "CF_VERSION_METADATA" },
    });
  });

  it("never clashes with the operational settings renderWranglerConfig writes", () => {
    const { compatibility_flags: _flags, ...bindings } = renderWorkerBindings(
      FACTS,
      SERVICE,
      SERVICE_ENV,
      STAGING,
    );
    expect(() =>
      renderWranglerConfig(
        { name: "example-staging", ...bindings },
        {
          compatibilityDate: "2026-10-06",
          workersDev: false,
          observability: { logs: true },
          customDomains: ["api.acme.example.com"],
          logpush: true,
        },
      ),
    ).not.toThrow();
  });
});
