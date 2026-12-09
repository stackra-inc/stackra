/**
 * Stackra file contract:
 * Purpose: unit tests of `cloudflareResourcePlanOf` (STA-3856): a generated service plans its prefixed queues and the
 *          dead letter queue of each consumed one, a bucket named by its variable or by Runway, and a KV namespace
 *          whose id goes into its variable; a hand-written member plans its wrangler.jsonc queues, buckets and only
 *          the KV entries whose id is an `ids` placeholder; a queue two members bind is planned once; every problem
 *          (no facts yet, no variable, a bad name, an unset placeholder) is reported together.
 * Boundary: test only; pure function, inline facts and settings.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2, 3 and 4); STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { cloudflareResourcePlanOf } from "#core/functions/cloudflare-resource-plan-of.function";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** gen's facts of a service with two queues (one consumed), a bucket and a KV namespace. */
function facts(member: string, overrides: Partial<WorkerBuildFacts> = {}): WorkerBuildFacts {
  return {
    version: 1,
    member,
    main: "worker.js",
    compatibilityFlags: ["nodejs_compat"],
    queues: [],
    crons: [],
    durableObjects: [],
    buckets: [],
    kv: [],
    secrets: [],
    probes: { health: "/healthz", ready: "/readyz" },
    versionProof: {
      binding: "CF_VERSION_METADATA",
      header: "x-stackra-version",
      route: "/-/version",
    },
    ...overrides,
  };
}

/** The parsed members of a Workers target, each read by key (a missing key fails the test). */
function members(block: Record<string, unknown>) {
  const parsed = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.parse({ members: block }).members;
  return (key: string) => {
    const found = parsed[key];
    if (found === undefined) throw new Error(`no member ${key}`);
    return found;
  };
}

describe(cloudflareResourcePlanOf, () => {
  it("plans a generated service's queues, dead letter queue, bucket and KV namespace", () => {
    const settings = members({
      identity: {
        path: "services/identity",
        service: {
          buckets: { MEDIA: "IDENTITY_MEDIA_BUCKET" },
          kv: { LOGIN_DIRECTORY: "LOGIN_DIRECTORY_KV_ID" },
        },
      },
    });
    const plan = cloudflareResourcePlanOf({
      environment: "staging",
      members: [
        {
          key: "identity",
          settings: settings("identity"),
          facts: facts("identity", {
            queues: [
              { name: "identity-events", binding: "EVENTS", consume: false, carries: "events" },
              { name: "identity-jobs", binding: "JOBS", consume: true, carries: "jobs" },
            ],
            buckets: [{ binding: "MEDIA" }],
            kv: [{ binding: "LOGIN_DIRECTORY" }],
          }),
        },
      ],
      env: {},
    });

    expect(plan).toEqual({
      environment: "staging",
      resources: [
        { kind: "queue", name: "staging-identity-events", members: ["identity"], variables: [] },
        { kind: "queue", name: "staging-identity-jobs", members: ["identity"], variables: [] },
        {
          kind: "queue",
          name: "staging-identity-jobs-dlq",
          members: ["identity"],
          variables: [],
          deadLetter: true,
        },
        {
          kind: "bucket",
          name: "identity-staging-media",
          members: ["identity"],
          variables: ["IDENTITY_MEDIA_BUCKET"],
        },
        {
          kind: "kv",
          name: "identity-staging-login-directory",
          members: ["identity"],
          variables: ["LOGIN_DIRECTORY_KV_ID"],
        },
      ],
    });
  });

  it("names a bucket by its variable when the run's environment sets it, and joins a shared queue once", () => {
    const settings = members({
      billing: {
        path: "services/billing",
        service: { buckets: { FILES: "BILLING_FILES_BUCKET" } },
      },
      notify: { path: "services/notify", service: {} },
    });
    const shared = {
      name: "billing-invoice-paid",
      binding: "INVOICE_PAID",
      carries: "events",
    } as const;
    const plan = cloudflareResourcePlanOf({
      environment: "production",
      members: [
        {
          key: "billing",
          settings: settings("billing"),
          facts: facts("billing", {
            queues: [{ ...shared, consume: false }],
            buckets: [{ binding: "FILES" }],
          }),
        },
        {
          key: "notify",
          settings: settings("notify"),
          facts: facts("notify", { queues: [{ ...shared, consume: true }] }),
        },
      ],
      env: { BILLING_FILES_BUCKET: "acme-billing-files" },
    });

    expect(plan.resources.map((spec) => [spec.kind, spec.name, spec.members.join("+")])).toEqual([
      ["queue", "production-billing-invoice-paid", "billing+notify"],
      ["queue", "production-billing-invoice-paid-dlq", "notify"],
      ["bucket", "acme-billing-files", "billing"],
    ]);
  });

  it("plans a hand-written member's wrangler.jsonc resources, and only placeholder KV ids", () => {
    const settings = members({
      login: {
        path: "workers/login",
        ids: { LOGIN_KV_ID: "LOGIN_KV_PLACEHOLDER" },
      },
    });
    const plan = cloudflareResourcePlanOf({
      environment: "staging",
      members: [
        {
          key: "login",
          settings: settings("login"),
          wrangler: {
            name: "login-directory",
            queues: {
              producers: [{ binding: "AUDIT", queue: "login-audit" }],
              consumers: [{ queue: "login-audit", dead_letter_queue: "login-audit-dlq" }],
            },
            r2_buckets: [{ binding: "ASSETS", bucket_name: "login-assets" }],
            kv_namespaces: [
              { binding: "DIRECTORY", id: "LOGIN_KV_PLACEHOLDER" },
              { binding: "CACHE", id: "0123456789abcdef0123456789abcdef" },
            ],
          },
        },
      ],
    });

    expect(plan.resources.map((spec) => [spec.kind, spec.name, spec.variables.join("+")])).toEqual([
      ["queue", "login-audit", ""],
      ["queue", "login-audit-dlq", ""],
      ["bucket", "login-assets", ""],
      ["kv", "login-directory-staging-directory", "LOGIN_KV_ID"],
    ]);
  });

  it("reports every problem together", () => {
    const settings = members({
      api: { path: "services/api", service: {} },
      media: { path: "services/media", service: {} },
      edge: { path: "workers/edge", ids: { EDGE_QUEUE: "EDGE_QUEUE_PLACEHOLDER" } },
    });
    let caught: unknown;
    try {
      cloudflareResourcePlanOf({
        environment: "staging",
        members: [
          { key: "api", settings: settings("api") },
          {
            key: "media",
            settings: settings("media"),
            facts: facts("media", { buckets: [{ binding: "FILES" }], kv: [{ binding: "CACHE" }] }),
          },
          {
            key: "edge",
            settings: settings("edge"),
            wrangler: {
              queues: { producers: [{ queue: "EDGE_QUEUE_PLACEHOLDER" }, { queue: "Bad_Name" }] },
            },
          },
        ],
        env: {},
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(RunwayInvalidError);
    const messages = (caught as RunwayInvalidError).issues.map((issue) => issue.message);
    expect(messages).toEqual([
      "api has no Workers build: run `stackra runway workers:export --env staging --member api` first",
      "the service binds FILES: name the env var holding its bucket name",
      "the service binds CACHE: name the env var holding its namespace id",
      "EDGE_QUEUE_PLACEHOLDER is a placeholder for EDGE_QUEUE: set EDGE_QUEUE in the run's environment, or write the name",
      "queue Bad_Name is not a Cloudflare Queues name (at most 63 lower-case letters, digits and dashes)",
    ]);
  });
});
