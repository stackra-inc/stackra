/**
 * Stackra file contract:
 * Purpose: unit tests of `checkWorkersGateway` (STA-3827): a generated service with no public hostname passes; its own
 *          or an environment's Custom Domain, `workersDev: true` or `previewUrls: true`, and defaults that would give
 *          one to every member, are refused with the fix in the message; `public: true` with a `publicReason` is the
 *          escape hatch, while either without the other is refused; web members keep their Custom Domains; gateway
 *          routes must name generated services, never share a mount or take the gateway's own paths, and no member
 *          may be keyed `gateway` while it routes; a block that does not parse reports only the gateway's own keys,
 *          and an absent block or a disabled gateway checks no route. The phase-2 policy (STA-3827): a full block
 *          (verify auth, telemetry, CORS with per-environment origins and collector, limits on every level) passes; a
 *          verifier that is not routed and a per-caller limit without `verify` are refused with the fix; a malformed
 *          origin, endpoint key, limit or collector URL is reported under the gateway's keys.
 * Boundary: test only; plain target blocks as runway.yaml holds them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import { describe, expect, it } from "@stackra/testing";

import { checkWorkersGateway } from "#core/functions/check-workers-gateway.function";

/** A generated service member at `services/<key>`, with `more` on top. */
const service = (key: string, more: Record<string, unknown> = {}) => ({
  path: `services/${key}`,
  service: {},
  ...more,
});

/** The issue paths of `block`. */
const paths = (block: unknown): string[] => checkWorkersGateway(block).map((issue) => issue.path);

describe("checkWorkersGateway", () => {
  it("passes private services and an absent block", () => {
    expect(checkWorkersGateway(undefined)).toEqual([]);
    expect(
      checkWorkersGateway({
        members: { billing: service("billing"), usage: service("usage") },
        gateway: { environments: { staging: { customDomains: ["api.billing.example.com"] } } },
      }),
    ).toEqual([]);
  });

  it("refuses a private service's public hostname at each layer, naming the fix", () => {
    const issues = checkWorkersGateway({
      members: {
        billing: service("billing", {
          customDomains: ["billing.example.com"],
          workersDev: true,
          environments: { staging: { customDomains: ["billing.staging.example.com"] } },
        }),
        usage: service("usage", { environments: { production: { previewUrls: true } } }),
      },
    });
    expect(issues.map((issue) => issue.path)).toEqual([
      "targets.cloudflare-workers.members.billing.customDomains",
      "targets.cloudflare-workers.members.billing.workersDev",
      "targets.cloudflare-workers.members.billing.environments.staging.customDomains",
      "targets.cloudflare-workers.members.usage.environments.production.previewUrls",
    ]);
    const [domain] = issues;
    expect(domain?.message).toContain(
      "billing is a private service behind the product's API gateway",
    );
    expect(domain?.message).toContain("gateway.environments.<env>.customDomains");
    expect(domain?.message).toContain("https://<api host>/billing/");
    expect(domain?.message).toContain("public: true");
  });

  it("refuses defaults that would open every member, private services included", () => {
    expect(
      paths({ defaults: { customDomains: ["x.example.com"] }, members: { api: service("api") } }),
    ).toEqual(["targets.cloudflare-workers.defaults.customDomains"]);
    // With no private member the defaults are the web members' business.
    expect(
      paths({ defaults: { workersDev: true }, members: { site: { path: "apps/site" } } }),
    ).toEqual([]);
  });

  it("keeps a public service's own host when it says why, and refuses either half alone", () => {
    expect(
      paths({
        members: {
          hooks: service("hooks", {
            customDomains: ["hooks.example.com"],
            public: true,
            publicReason: "A payment provider posts to this host and cannot follow a move",
          }),
        },
      }),
    ).toEqual([]);
    expect(
      paths({
        members: {
          hooks: service("hooks", { customDomains: ["hooks.example.com"], public: true }),
          other: service("other", { publicReason: "Listed by a partner who cannot change it" }),
        },
      }),
    ).toEqual([
      "targets.cloudflare-workers.members.hooks.publicReason",
      "targets.cloudflare-workers.members.other.public",
    ]);
  });

  it("leaves web members' Custom Domains alone", () => {
    expect(
      paths({
        members: { docs: { path: "apps/docs", kind: "docs", customDomains: ["docs.example.com"] } },
      }),
    ).toEqual([]);
  });

  it("refuses a route to no member, to a hand-written member, a shared mount and a reserved one", () => {
    const issues = checkWorkersGateway({
      members: {
        billing: service("billing"),
        usage: service("usage"),
        meter: service("meter"),
        site: { path: "apps/site" },
      },
      gateway: {
        routes: {
          ghost: { mount: "/ghost" },
          site: { mount: "/site" },
          usage: { mount: "/billing" },
          meter: { mount: "/-/meter" },
        },
      },
    });
    expect(issues.map((issue) => issue.path)).toEqual([
      "targets.cloudflare-workers.gateway.routes.ghost",
      "targets.cloudflare-workers.gateway.routes.site",
      "targets.cloudflare-workers.gateway.routes.usage.mount",
      "targets.cloudflare-workers.gateway.routes.meter.mount",
    ]);
    expect(issues[2]?.message).toContain("usage and billing are both mounted at /billing");
    expect(issues[3]?.message).toContain("the gateway's own path (/-)");
  });

  it("refuses a member keyed gateway while the gateway routes, and checks no route when it is off", () => {
    expect(paths({ members: { gateway: service("gateway") } })).toEqual([
      "targets.cloudflare-workers.members.gateway",
    ]);
    expect(
      paths({
        members: {
          gateway: service("gateway", { public: true, publicReason: "Kept as it was before" }),
        },
        gateway: { enabled: false, routes: { ghost: { mount: "/ghost" } } },
      }),
    ).toEqual([]);
  });

  it("reports only the gateway's own keys of a block that does not parse", () => {
    expect(
      paths({
        members: { api: { path: "services/api", service: {}, public: "yes", bogus: 1 } },
        gateway: { routes: { api: { mount: "billing" } } },
      }),
    ).toEqual([
      // The route is an object, not `false`, so zod reports the bad mount at its own key.
      "targets.cloudflare-workers.gateway.routes.api.mount",
      "targets.cloudflare-workers.members.api.public",
    ]);
  });

  it("passes the whole phase-2 policy: verify auth, telemetry, CORS and limits on every level", () => {
    expect(
      checkWorkersGateway({
        members: { billing: service("billing"), usage: service("usage") },
        gateway: {
          auth: { mode: "verify", verifier: "usage", signingKeys: "BILLING_EDGE_KEYS" },
          telemetry: {
            logSampleRate: 0.1,
            endpoint: "https://otel.example.com",
            headersSecret: "OTLP_HEADERS",
          },
          cors: {
            origins: ["https://app.example.com", "https://*.example.com"],
            credentials: true,
          },
          requestLimits: { bodyBytes: 1_048_576, rateLimit: { requests: 600, windowSeconds: 60 } },
          routes: {
            billing: {
              requestLimits: { rateLimit: { requests: 100, windowSeconds: 60, per: "caller" } },
              endpoints: { "POST /invoices": { bodyBytes: 65_536 } },
            },
          },
          environments: {
            staging: {
              customDomains: ["api.billing.staging.example.com"],
              cors: { origins: ["http://localhost:5173"] },
              telemetry: { endpoint: "https://otel.staging.example.com" },
            },
          },
        },
      }),
    ).toEqual([]);
  });

  it("refuses a verifier that is not routed and a per-caller limit without verify, naming the fix", () => {
    const issues = checkWorkersGateway({
      members: { billing: service("billing"), usage: service("usage") },
      gateway: {
        auth: { verifier: "ledger" },
        requestLimits: { rateLimit: { requests: 10, windowSeconds: 1, per: "caller" } },
        routes: {
          usage: false,
          billing: {
            endpoints: {
              "GET /quotas": { rateLimit: { requests: 1, windowSeconds: 1, per: "caller" } },
            },
          },
        },
      },
    });
    expect(issues.map((issue) => issue.path)).toEqual([
      "targets.cloudflare-workers.gateway.auth.verifier",
      "targets.cloudflare-workers.gateway.requestLimits.rateLimit.per",
      "targets.cloudflare-workers.gateway.routes.billing.endpoints.GET /quotas.rateLimit.per",
    ]);
    expect(issues[0]?.message).toBe("ledger is not a routed service: name one of billing");
    expect(issues[1]?.message).toContain("needs gateway.auth.mode: verify");
  });

  it("reports a malformed origin, endpoint key, limit or collector under the gateway's keys", () => {
    expect(
      paths({
        members: { billing: service("billing") },
        gateway: {
          cors: { origins: ["app.example.com"] },
          telemetry: { endpoint: "otel" },
          requestLimits: { bodyBytes: 0 },
          routes: { billing: { endpoints: { "post /x": {} } } },
        },
      }).sort(),
    ).toEqual([
      "targets.cloudflare-workers.gateway.cors.origins.0",
      "targets.cloudflare-workers.gateway.requestLimits.bodyBytes",
      "targets.cloudflare-workers.gateway.routes.billing",
      "targets.cloudflare-workers.gateway.telemetry.endpoint",
    ]);
  });
});
