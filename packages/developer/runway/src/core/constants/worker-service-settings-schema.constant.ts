/**
 * Stackra file contract:
 * Purpose: `WORKER_SERVICE_SETTINGS_SCHEMA`, the `service` block of a `targets.cloudflare-workers.members.<key>` entry
 *          for a generated Stackra service on Workers (ADR 0542): the env var holding the Hyperdrive id, the queue
 *          consumer limits and dead letter suffix, the env vars of R2 bucket names and KV namespace ids by binding, the
 *          Secrets Store id and which secrets it holds (each store name a template over `{environment}`, with a
 *          per-environment override map, so staging and production bind their own store secrets, STA-3796), the
 *          queue name prefix (a template over `{environment}`,
 *          `{environment}-` by default, so each environment has its own queues), the placement region near the database, the direct
 *          database URL secret the migration step uses, and the Worker's name per environment (a template over
 *          `{member}` and `{environment}`, `{member}-{environment}` by default, so staging and production are two
 *          Workers and never share a deployment).
 * Boundary: validation with defaults; every value is a name, a limit or an env var name, never an id or a secret: ids
 *           are read from the job environment at deploy (as `ids` are today). With this block the member's bindings
 *           are rendered from gen's facts and these settings (`renderWorkerBindings`), so its wrangler.jsonc holds no
 *           binding by hand (ADR 0519 as amended by 0542).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2, 3, 4 and 8); ADR 0519 (decision 1, amended); ADR 0173; STA-3796.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { SECRETS_STORE_NAME_RULE } from "#core/constants/secrets-store-name-rule.constant";
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";

/** An env var name the deploy job holds. */
const VAR = z.string().regex(/^[A-Z][A-Z0-9_]*$/, "Expected a SCREAMING_SNAKE env var name");

/** The range of each consumer limit, with no default: the defaults belong to the all-queues block alone. */
const LIMITS = {
  maxBatchSize: z.int().min(1).max(100),
  maxBatchTimeout: z.int().min(0).max(60),
  maxRetries: z.int().min(0).max(100),
  maxConcurrency: z.int().min(1).max(250).nullable(),
  retryDelay: z.int().min(0).max(43_200),
};

/** The consumer limits of every queue, each with its default. */
const CONSUMER_SCHEMA = z.strictObject({
  maxBatchSize: LIMITS.maxBatchSize.default(10),
  maxBatchTimeout: LIMITS.maxBatchTimeout.default(5),
  maxRetries: LIMITS.maxRetries.default(3),
  maxConcurrency: LIMITS.maxConcurrency.default(null),
  retryDelay: LIMITS.retryDelay.default(30),
});

/**
 * One queue's own limits: each optional and never defaulted, so a limit the queue leaves unset keeps the all-queues
 * value (`CONSUMER_SCHEMA.partial()` would fill every unset limit with its default and override the consumer block).
 */
const PER_QUEUE_SCHEMA = z.strictObject({
  maxBatchSize: LIMITS.maxBatchSize.optional(),
  maxBatchTimeout: LIMITS.maxBatchTimeout.optional(),
  maxRetries: LIMITS.maxRetries.optional(),
  maxConcurrency: LIMITS.maxConcurrency.optional(),
  retryDelay: LIMITS.retryDelay.optional(),
});

/**
 * A Worker name template: lower-case letters, digits and dashes, with `{member}` and `{environment}` placeholders.
 * The rendered name is checked again against Cloudflare's 63-character limit by `workerNameOf`.
 */
const NAME_TEMPLATE = z
  .string()
  .regex(
    /^(?:[a-z0-9-]|\{member\}|\{environment\})+$/,
    "Expected lower-case letters, digits, dashes, {member} and {environment}",
  );

/**
 * The queue name prefix template: empty, or lower-case letters, digits, dashes and `{environment}`, ending in a dash.
 * The rendered prefix is checked again by `queueNamePrefixOf`.
 */
const NAME_PREFIX = z
  .string()
  .regex(
    /^(?:(?:[a-z0-9]|\{environment\})(?:[a-z0-9-]|\{environment\})*-)?$/,
    "Expected lower-case letters, digits, dashes and {environment}, ending in a dash",
  );

/**
 * A Secrets Store secret name as runway.yaml writes it: `SECRETS_STORE_NAME_PATTERN` (lower-case letters, digits and
 * underscores) with an optional `{environment}` placeholder, replaced by the deploy's environment
 * (`billing_{environment}_stripe_key` binds `billing_staging_stripe_key` in staging). The rendered name is checked
 * against the store's rule again by `secretsStoreNamesOf`, so a name the vault cannot sync never reaches a deploy.
 */
const STORE_NAME = z
  .string()
  .regex(
    /^(?:[a-z0-9_]|\{environment\})+$/,
    `Expected a Secrets Store name: ${SECRETS_STORE_NAME_RULE}, with {environment} where the environment goes`,
  );

/** The store secrets of a map: the binding the code reads (an env var name) to its store secret name. */
const STORE_SECRETS = z.record(VAR, STORE_NAME);

/** A runway environment, the key of a per-environment override (a misspelt `prod` fails the schema). */
const ENVIRONMENT = z.enum(
  Enum.values(RunwayEnvironment) as [RunwayEnvironment, ...RunwayEnvironment[]],
);

/**
 * The Secrets Store block. `secrets` is every environment's map; `environments.<env>.secrets` replaces single store
 * names in that environment only. An override may only rename a binding `secrets` already lists: every environment
 * binds the same secrets (the code reads one set), only their store names differ.
 */
const SECRETS_STORE_SCHEMA = z
  .strictObject({
    storeId: VAR,
    secrets: STORE_SECRETS,
    environments: z
      .partialRecord(ENVIRONMENT, z.strictObject({ secrets: STORE_SECRETS }))
      .optional(),
  })
  .superRefine((store, context) => {
    for (const [environment, override] of Object.entries(store.environments ?? {}))
      for (const binding of Object.keys(override?.secrets ?? {}))
        if (!(binding in store.secrets))
          context.addIssue({
            code: "custom",
            path: ["environments", environment, "secrets", binding],
            message: `secretsStore.secrets binds no ${binding}: every environment binds the same secrets, so list it there first`,
          });
  });

/** The default prefix: the environment, so staging and production never share a queue. */
const DEFAULT_NAME_PREFIX = "{environment}-";

/** The settings of a generated Workers service. */
export const WORKER_SERVICE_SETTINGS_SCHEMA = z.strictObject({
  /** The Worker's name in each environment: a template over `{member}` (the runway member key) and `{environment}`. */
  name: NAME_TEMPLATE.default("{member}-{environment}"),
  /** The env var holding the Hyperdrive configuration id of each environment. */
  hyperdrive: z.strictObject({ id: VAR }).optional(),
  /** Queue consumer limits, all queues then per queue name, the dead letter queue suffix and the name prefix. */
  queues: z
    .strictObject({
      consumer: CONSUMER_SCHEMA.default(() => CONSUMER_SCHEMA.parse({})),
      perQueue: z.record(z.string().min(1), PER_QUEUE_SCHEMA).default(() => ({})),
      deadLetterSuffix: z
        .string()
        .regex(/^-[a-z0-9-]+$/)
        .default("-dlq"),
      // A template over `{environment}`: queues are account-wide with one consumer each, so every environment has
      // its own (`queueNamePrefixOf`); a fixed prefix (`acme-`) may come before or after it.
      namePrefix: NAME_PREFIX.default(DEFAULT_NAME_PREFIX),
    })
    .default(() => ({
      consumer: CONSUMER_SCHEMA.parse({}),
      perQueue: {},
      deadLetterSuffix: "-dlq",
      namePrefix: DEFAULT_NAME_PREFIX,
    })),
  /** The env var of each R2 bucket name, by binding. */
  buckets: z.record(z.string().regex(/^[A-Z][A-Z0-9_]*$/), VAR).default(() => ({})),
  /** The env var of each KV namespace id, by binding. */
  kv: z.record(z.string().regex(/^[A-Z][A-Z0-9_]*$/), VAR).default(() => ({})),
  /**
   * The Secrets Store: the env var of its id and the secrets it holds (env name to store secret name), each name a
   * template over `{environment}`, with per-environment overrides (`environments.<env>.secrets`). A store secret name
   * keeps the store's rule (`SECRETS_STORE_NAME_PATTERN`), so a name the vault cannot sync never reaches a deploy.
   */
  secretsStore: SECRETS_STORE_SCHEMA.optional(),
  /** Where the Worker runs: a region near the database (`aws:eu-central-1`). */
  placement: z.strictObject({ region: z.string().regex(/^[a-z]+:[a-z0-9-]+$/) }).optional(),
  /** The secret holding the direct (non-Hyperdrive) database URL the migration step connects with. */
  migrationsUrl: VAR.default("STACKRA_DIRECT_DATABASE_URL"),
});
