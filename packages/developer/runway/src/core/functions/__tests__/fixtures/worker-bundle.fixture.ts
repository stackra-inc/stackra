/**
 * Stackra file contract:
 * Purpose: the shared fixtures of the one-Worker bundle and Workers for Platforms tests: gen's facts of two services
 *          of one app (`orders`, which consumes its job queue and produces events, and `billing`, which consumes the
 *          events and runs a second cron), sharing one Hyperdrive database and one lock class; their merged bundle;
 *          the `targets.cloudflare-wfp` block naming every id and secret by env var; and the job environment holding
 *          them (no real account, token or secret).
 * Boundary: test only; data.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08).
 */
import { CLOUDFLARE_WFP_SETTINGS_SCHEMA } from "#core/constants/cloudflare-wfp-settings-schema.constant";
import { WORKER_BUILD_FACTS_SCHEMA } from "#core/constants/worker-build-facts-schema.constant";
import { mergeWorkerBuildFacts } from "#core/functions/merge-worker-build-facts.function";
import type { CloudflareWfpSettings } from "#core/types/cloudflare-wfp-settings.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerBundleFacts } from "#core/types/worker-bundle-facts.type";

/** The parts every service's facts share. */
const COMMON = {
  version: 1,
  main: ".stackra/entry/worker.ts",
  compatibilityFlags: ["nodejs_compat"],
  database: { binding: "HYPERDRIVE", migrations: ".stackra/migrations" },
  kv: [],
  probes: { health: "/healthz", ready: "/readyz" },
  versionProof: {
    binding: "CF_VERSION_METADATA",
    header: "x-stackra-version",
    route: "/-/version",
  },
} as const;

/** The orders service: consumes its jobs, produces events, runs the minute cron, binds the lock class. */
export const ORDERS_FACTS: WorkerBuildFacts = WORKER_BUILD_FACTS_SCHEMA.parse({
  ...COMMON,
  member: "orders",
  queues: [
    { name: "orders-jobs", binding: "QUEUE_ORDERS_JOBS", consume: true, carries: "jobs" },
    { name: "events", binding: "QUEUE_EVENTS", consume: false, carries: "events" },
  ],
  crons: [{ cron: "* * * * *", runs: "tick relay" }],
  durableObjects: [{ binding: "LOCKS", className: "LockObject", from: "@stackra/locking/worker" }],
  buckets: [],
  kv: [{ binding: "CACHE" }],
  secrets: ["ORDERS_SIGNING_KEY"],
});

/** The billing service: consumes the events, runs two crons, binds the lock and realtime classes and a bucket. */
export const BILLING_FACTS: WorkerBuildFacts = WORKER_BUILD_FACTS_SCHEMA.parse({
  ...COMMON,
  member: "billing",
  queues: [{ name: "events", binding: "QUEUE_EVENTS", consume: true, carries: "events" }],
  crons: [
    { cron: "* * * * *", runs: "tick" },
    { cron: "0 3 * * *", runs: "billing.invoice.close@1" },
  ],
  durableObjects: [
    { binding: "LOCKS", className: "LockObject", from: "@stackra/locking/worker" },
    {
      binding: "REALTIME_ROOMS",
      className: "RealtimeRoomObject",
      from: "@stackra/realtime/worker",
    },
  ],
  buckets: [{ binding: "FILES" }],
  secrets: ["BILLING_WEBHOOK_KEY"],
});

/** The two services merged into the `shop-42` bundle, billing mounted at `/pay`. */
export const BUNDLE: WorkerBundleFacts = mergeWorkerBuildFacts("shop-42", [
  { member: "billing", folder: "services/billing", mount: "/pay", facts: BILLING_FACTS },
  { member: "orders", folder: "services/orders", facts: ORDERS_FACTS },
]);

/** The `targets.cloudflare-wfp` block, as runway.yaml would write it. */
export const WFP_INPUT = {
  namespace: "agentic-apps",
  ids: { app: "$STACKRA_APP_ID", tenant: "$STACKRA_TENANT_ID" },
  script: "{tenant}-{app}-{environment}",
  tags: ["plan-free"],
  members: {
    orders: { path: "services/orders" },
    billing: { path: "services/billing", mount: "/pay" },
  },
  compatibilityDate: "2026-12-01",
  service: {
    hyperdrive: { id: "SHOP_HYPERDRIVE_ID" },
    buckets: { FILES: "SHOP_FILES_BUCKET" },
    kv: { CACHE: "SHOP_CACHE_KV_ID" },
  },
  d1: { LEGACY: "SHOP_LEGACY_D1_ID" },
  vars: { APP_REGION: "eu" },
  outbound: {
    url: "$TANEL_APP_SERVICES_URL",
    token: { binding: "APP_SERVICES_TOKEN", secret: "TANEL_APP_TOKEN" },
  },
  consumers: "platform",
} as const;

/** The parsed block, with its defaults. */
export const WFP: CloudflareWfpSettings = CLOUDFLARE_WFP_SETTINGS_SCHEMA.parse(WFP_INPUT);

/** The deploy job's environment: every id, the account and token, and fake secret values. */
export const WFP_ENV: Readonly<Record<string, string>> = {
  STACKRA_APP_ID: "shop-42",
  STACKRA_TENANT_ID: "acme",
  CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef0123456789abcdef",
  CLOUDFLARE_WFP_API_TOKEN: "fake-token-value",
  SHOP_HYPERDRIVE_ID: "0123456789abcdef0123456789abcdef",
  SHOP_FILES_BUCKET: "shop-42-files",
  SHOP_CACHE_KV_ID: "fedcba9876543210fedcba9876543210",
  SHOP_LEGACY_D1_ID: "11111111-2222-3333-4444-555555555555",
  TANEL_APP_SERVICES_URL: "https://gateway.example/api/app-services",
  TANEL_APP_TOKEN: "fake-app-token",
  ORDERS_SIGNING_KEY: "fake-orders-key",
  BILLING_WEBHOOK_KEY: "fake-billing-key",
  STACKRA_TICK_KEY: "fake-tick-key",
};
