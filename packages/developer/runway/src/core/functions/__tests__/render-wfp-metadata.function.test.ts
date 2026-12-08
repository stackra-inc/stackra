/**
 * Stackra file contract:
 * Purpose: unit tests of `renderWfpMetadata`: every binding of the bundle in the Cloudflare API's form (Hyperdrive,
 *          queue producers with the environment's names, R2, KV, Durable Objects, version metadata, D1, plain-text vars
 *          and the outbound gateway URL), no secret and no Cron Trigger; the Durable Object migrations of a first
 *          upload, only the new class after a live tag, none when every class is live; and the refusals of one
 *          render reported together with the paths of `targets.cloudflare-wfp`: an unset id, a consumed queue under
 *          `consumers: refuse`, a placement, a var that shadows a secret, an outbound URL that is not https.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08); ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import { CLOUDFLARE_WFP_SETTINGS_SCHEMA } from "#core/constants/cloudflare-wfp-settings-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { renderWfpMetadata } from "#core/functions/render-wfp-metadata.function";

import { BUNDLE, WFP, WFP_ENV, WFP_INPUT } from "./fixtures/worker-bundle.fixture";

/** The options of a production render of a first upload. */
const OPTIONS = {
  environment: "production",
  mainModule: "worker.js",
  tags: ["app-shop-42"],
} as const;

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

describe("renderWfpMetadata", () => {
  it("renders every binding in the API's form, with no secret and no Cron Trigger", () => {
    const metadata = renderWfpMetadata(BUNDLE, WFP, WFP_ENV, OPTIONS);
    expect(metadata.main_module).toBe("worker.js");
    expect(metadata.compatibility_date).toBe("2026-12-01");
    expect(metadata.compatibility_flags).toEqual(["nodejs_compat"]);
    expect(metadata.tags).toEqual(["app-shop-42"]);
    expect(metadata.bindings).toEqual([
      { type: "hyperdrive", name: "HYPERDRIVE", id: "0123456789abcdef0123456789abcdef" },
      { type: "queue", name: "QUEUE_EVENTS", queue_name: "production-events" },
      { type: "queue", name: "QUEUE_ORDERS_JOBS", queue_name: "production-orders-jobs" },
      { type: "r2_bucket", name: "FILES", bucket_name: "shop-42-files" },
      { type: "kv_namespace", name: "CACHE", namespace_id: "fedcba9876543210fedcba9876543210" },
      { type: "durable_object_namespace", name: "LOCKS", class_name: "LockObject" },
      {
        type: "durable_object_namespace",
        name: "REALTIME_ROOMS",
        class_name: "RealtimeRoomObject",
      },
      { type: "version_metadata", name: "CF_VERSION_METADATA" },
      { type: "d1", name: "LEGACY", id: "11111111-2222-3333-4444-555555555555" },
      { type: "plain_text", name: "APP_REGION", text: "eu" },
      {
        type: "plain_text",
        name: "APP_SERVICES_URL",
        text: "https://gateway.example/api/app-services",
      },
    ]);
    expect(JSON.stringify(metadata)).not.toContain("fake-");
    expect(metadata).not.toHaveProperty("triggers");
  });

  it("migrates every class on a first upload, only the new one after a live tag, none when all are live", () => {
    expect(renderWfpMetadata(BUNDLE, WFP, WFP_ENV, OPTIONS).migrations).toEqual({
      new_tag: "RealtimeRoomObject-v1",
      steps: [
        { new_sqlite_classes: ["LockObject"] },
        { new_sqlite_classes: ["RealtimeRoomObject"] },
      ],
    });
    const live = {
      id: "acme-shop-42-production",
      tags: [],
      migrationTag: "LockObject-v1",
      classes: ["LockObject"],
    };
    expect(renderWfpMetadata(BUNDLE, WFP, WFP_ENV, { ...OPTIONS, live }).migrations).toEqual({
      old_tag: "LockObject-v1",
      new_tag: "RealtimeRoomObject-v1",
      steps: [{ new_sqlite_classes: ["RealtimeRoomObject"] }],
    });
    const all = {
      ...live,
      migrationTag: "RealtimeRoomObject-v1",
      classes: ["LockObject", "RealtimeRoomObject"],
    };
    expect(renderWfpMetadata(BUNDLE, WFP, WFP_ENV, { ...OPTIONS, live: all })).not.toHaveProperty(
      "migrations",
    );
  });

  it("reports every problem of one render together, at the destination's paths", () => {
    const settings = CLOUDFLARE_WFP_SETTINGS_SCHEMA.parse({
      ...WFP_INPUT,
      consumers: "refuse",
      service: { ...WFP_INPUT.service, placement: { region: "aws:eu-central-1" } },
      vars: { ORDERS_SIGNING_KEY: "shadow" },
      outbound: { url: "$PLAIN_URL" },
    });
    const env = { ...WFP_ENV, SHOP_HYPERDRIVE_ID: "", PLAIN_URL: "http://plain.example" };
    const { issues } = refusal(() => renderWfpMetadata(BUNDLE, settings, env, OPTIONS));
    const paths = issues.map((issue) => issue.path);
    expect(paths).toContain("targets.cloudflare-wfp.service.hyperdrive.id");
    expect(paths).toContain("targets.cloudflare-wfp.service.placement");
    expect(paths).toContain("targets.cloudflare-wfp.consumers");
    expect(paths).toContain("targets.cloudflare-wfp.outbound.url");
    expect(issues.map((issue) => issue.message).join("\n")).toContain(
      "ORDERS_SIGNING_KEY is bound more than once",
    );
    // A refusal names the variable, never its value.
    expect(JSON.stringify(issues)).not.toContain("fake-");
  });
});
