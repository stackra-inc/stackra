/**
 * Stackra file contract:
 * Purpose: unit tests of `gatewayPlanOf`, `gatewaySecretsOf` and `renderGatewayConfig`'s vars (STA-3827, phase 2): a
 *          block with no policy keys plans the first phase's gateway (passthrough auth, telemetry on, no origins, no
 *          limits, the first routed service as verifier) and carries no secret; the policy of runway.yaml reaches the
 *          plan (auth, telemetry, CORS answer, limits on every level); the signing key is a secret once the gateway
 *          verifies callers or counts any rate limit, and the collector's headers once named; the deploy config
 *          names the environment, the Worker as the OTLP service, and the environment's origins and collector over
 *          the block's, leaving each out when none is set.
 * Boundary: test only; settings parsed through the target schema, facts as the Workers export writes them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-09); ADR 0209 (amendment of
 *                     2026-12-09); STA-3827.
 */
import { describe, expect, it } from "@stackra/testing";

import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { gatewayPlanOf } from "#core/functions/gateway-plan-of.function";
import { gatewaySecretsOf } from "#core/functions/gateway-secrets-of.function";
import { renderGatewayConfig } from "#core/functions/render-gateway-config.function";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** The target block with billing and usage, and `gateway` as written. */
const settingsOf = (gateway: Record<string, unknown> = {}) =>
  CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.parse({
    members: {
      billing: { path: "services/billing", service: {} },
      usage: { path: "services/usage", service: {} },
    },
    gateway,
  });

/** Facts with one route, as the Workers export writes them. */
const facts = {
  probes: { health: "/healthz", ready: "/readyz" },
  routes: [
    { method: "POST", path: "/invoices", endpoint: "billing.invoice.create@1", anonymous: false },
  ],
} as unknown as WorkerBuildFacts;

describe("gatewayPlanOf", () => {
  it("plans the first phase's gateway for a block with no policy keys", () => {
    const plan = gatewayPlanOf(settingsOf(), () => facts);
    expect(plan.auth).toEqual({ mode: "passthrough", verifier: "billing" });
    expect(plan.telemetry).toEqual({ metrics: true, traces: true, logs: true, logSampleRate: 1 });
    expect(plan.limits).toEqual({});
    expect(plan.cors.credentials).toBe(false);
    expect(plan.services.map((service) => Object.keys(service).sort())).toEqual([
      ["binding", "member", "mount", "probes", "routes"],
      ["binding", "member", "mount", "probes", "routes"],
    ]);
    expect(gatewaySecretsOf(settingsOf())).toEqual({});
  });

  it("carries runway.yaml's policy into the plan", () => {
    const plan = gatewayPlanOf(
      settingsOf({
        auth: { mode: "verify", verifier: "usage" },
        telemetry: { metrics: false, logSampleRate: 0.25 },
        cors: { methods: ["GET"], credentials: true, maxAgeSeconds: 60 },
        requestLimits: { bodyBytes: 2048 },
        routes: {
          billing: {
            requestLimits: { rateLimit: { requests: 5, windowSeconds: 10 } },
            endpoints: { "POST /invoices": { bodyBytes: 512 } },
          },
        },
      }),
      () => facts,
    );
    expect(plan.auth).toEqual({ mode: "verify", verifier: "usage" });
    expect(plan.telemetry).toMatchObject({ metrics: false, traces: true, logSampleRate: 0.25 });
    expect(plan.cors).toMatchObject({ methods: ["GET"], credentials: true, maxAgeSeconds: 60 });
    expect(plan.limits).toEqual({ bodyBytes: 2048 });
    expect(plan.services[0]).toMatchObject({
      member: "billing",
      limits: { rateLimit: { requests: 5, windowSeconds: 10, per: "client" } },
      endpoints: { "POST /invoices": { bodyBytes: 512 } },
    });
  });
});

describe("gatewaySecretsOf", () => {
  it("names the signing key once the gateway verifies or counts a rate limit, and the collector's headers", () => {
    expect(gatewaySecretsOf(settingsOf({ auth: { mode: "verify" } }))).toEqual({
      STACKRA_EDGE_SIGNING_KEYS: "STACKRA_EDGE_SIGNING_KEYS",
    });
    expect(
      gatewaySecretsOf(
        settingsOf({
          auth: { signingKeys: "BILLING_EDGE_KEYS" },
          routes: {
            usage: {
              endpoints: { "GET /quotas": { rateLimit: { requests: 1, windowSeconds: 1 } } },
            },
          },
          telemetry: { headersSecret: "BILLING_OTLP_HEADERS" },
        }),
      ),
    ).toEqual({
      STACKRA_EDGE_SIGNING_KEYS: "BILLING_EDGE_KEYS",
      OTEL_EXPORTER_OTLP_HEADERS: "BILLING_OTLP_HEADERS",
    });
    expect(gatewaySecretsOf(settingsOf({ requestLimits: { bodyBytes: 10 } }))).toEqual({});
  });
});

describe("renderGatewayConfig vars", () => {
  it("names the environment and the Worker, and leaves out origins and collector when none is set", () => {
    const config = renderGatewayConfig(settingsOf(), "staging", {}, "worker.js");
    expect(config["vars"]).toEqual({
      STACKRA_ENVIRONMENT: "staging",
      OTEL_SERVICE_NAME: "gateway-staging",
    });
  });

  it("takes the environment's origins and collector over the block's", () => {
    const settings = settingsOf({
      cors: { origins: ["https://app.example.com", "https://*.example.com"] },
      telemetry: { endpoint: "https://otel.example.com" },
      environments: {
        staging: {
          cors: { origins: ["http://localhost:5173"] },
          telemetry: { endpoint: "https://otel.staging.example.com" },
        },
      },
    });
    expect(renderGatewayConfig(settings, "production", {}, "worker.js")["vars"]).toMatchObject({
      STACKRA_GATEWAY_CORS_ORIGINS: "https://app.example.com,https://*.example.com",
      OTEL_EXPORTER_OTLP_ENDPOINT: "https://otel.example.com",
    });
    expect(renderGatewayConfig(settings, "staging", {}, "worker.js")["vars"]).toMatchObject({
      STACKRA_GATEWAY_CORS_ORIGINS: "http://localhost:5173",
      OTEL_EXPORTER_OTLP_ENDPOINT: "https://otel.staging.example.com",
    });
  });
});
