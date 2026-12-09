/**
 * Stackra file contract:
 * Purpose: unit tests of `emitGatewayWorker` (STA-3827), running the module it writes against fake service bindings:
 *          a call reaches its service by mount, method and path with the mount stripped; an unknown path or mount is a
 *          404 and a wrong method a 405 with `Allow`, both as RFC 9457 problem details equal to `problemOf`'s row of
 *          the one error table (STA-3952); `/healthz` and `/readyz`
 *          aggregate every service (503 when one is down); the caller's `Authorization` passes untouched, none is
 *          added, and a caller's `x-stackra-internal-*` and `x-stackra-gateway-*` headers are dropped; the request id
 *          is kept or minted and the trace continued with a new span; the service's `x-stackra-version` comes back and
 *          the gateway names its own on its answers and at `/-/version`; a binding that throws is a 503; mounts match
 *          as Workers for Platforms bundle mode's do (longest prefix, stripped, `/` as the Encore-style root); and a
 *          plan where two services on one mount claim one route is refused.
 * Boundary: test only; the module is written to a temporary folder and imported, bindings are plain objects.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-09); ADR 0232 (amendment of
 *                     2026-12-09); STA-3827; STA-3622.
 */
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { ErrorKind, problemOf, TransportCode } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { emitGatewayWorker } from "#core/functions/emit-gateway-worker.function";
import type { GatewayWorkerPlan } from "#core/types/gateway-worker-plan.type";

const PROBES = { health: "/healthz", ready: "/readyz" };

/** Billing at /billing, usage at /usage and an Encore-style service at the root. */
const PLAN: GatewayWorkerPlan = {
  services: [
    {
      member: "billing",
      mount: "/billing",
      binding: "SVC_BILLING",
      probes: PROBES,
      routes: [
        {
          method: "GET",
          path: "/app/memberships",
          endpoint: "billing.membership.list@1",
          anonymous: false,
        },
        {
          method: "POST",
          path: "/app/memberships",
          endpoint: "billing.membership.create@1",
          anonymous: false,
        },
        {
          method: "GET",
          path: "/app/memberships/:membershipId",
          endpoint: "billing.membership.show@1",
          anonymous: false,
        },
        {
          method: "GET",
          path: "/app/memberships/current",
          endpoint: "billing.membership.current@1",
          anonymous: false,
        },
        { method: "*", path: "/realtime/room/*", endpoint: "RoomController", anonymous: true },
      ],
    },
    {
      member: "usage",
      mount: "/usage",
      binding: "SVC_USAGE",
      probes: PROBES,
      routes: [
        { method: "GET", path: "/app/quotas", endpoint: "usage.quota.list@1", anonymous: false },
      ],
    },
    {
      member: "site",
      mount: "/",
      binding: "SVC_SITE",
      probes: PROBES,
      routes: [
        { method: "GET", path: "/public/status", endpoint: "site.status.show@1", anonymous: true },
      ],
    },
  ],
};

/** Each service of the plan by member key, for tests that move one. */
function serviceOf(member: string): GatewayWorkerPlan["services"][number] {
  const service = PLAN.services.find((row) => row.member === member);
  if (service === undefined) throw new Error(`no ${member} in the plan`);
  return service;
}

type Gateway = { fetch: (request: Request, env: Record<string, unknown>) => Promise<Response> };

/** The gateway module of `plan`, written and imported. */
async function gateway(plan: GatewayWorkerPlan = PLAN): Promise<Gateway> {
  const folder = mkdtempSync(join(tmpdir(), "stackra-gateway-"));
  const file = join(folder, "worker.mjs");
  writeFileSync(file, emitGatewayWorker(plan).content);
  return ((await import(/* @vite-ignore */ pathToFileURL(file).href)) as { default: Gateway })
    .default;
}

/** A fake service binding that records each call and answers `status` with its own version header. */
function binding(status = 200, version = "svc-version") {
  const calls: Request[] = [];
  return {
    calls,
    fetch: async (request: Request) => {
      calls.push(request);
      return new Response(JSON.stringify({ path: new URL(request.url).pathname }), {
        status,
        headers: { "x-stackra-version": version, "content-type": "application/json" },
      });
    },
  };
}

/** The bindings of a gateway whose every service answers `status`. */
function env(status = 200) {
  return {
    SVC_BILLING: binding(status, "billing-v2"),
    SVC_USAGE: binding(status, "usage-v7"),
    SVC_SITE: binding(status, "site-v1"),
    CF_VERSION_METADATA: { id: "gateway-v3" },
  };
}

describe("emitGatewayWorker", () => {
  it("writes one plain module at the gateway entry", () => {
    const file = emitGatewayWorker(PLAN);
    expect(file.path).toBe(".stackra/gateway/worker.js");
    expect(file.content).toContain("const TABLE = {");
    expect(file.content).not.toMatch(/^import /m);
  });

  it("routes by mount, method and path, the mount stripped, most specific route first", async () => {
    const worker = await gateway();
    const bindings = env();
    const answer = await worker.fetch(
      new Request("https://api.example.com/billing/app/memberships/current?x=1"),
      bindings,
    );
    expect(answer.status).toBe(200);
    expect(answer.headers.get("x-stackra-version")).toBe("billing-v2");
    const [call] = bindings.SVC_BILLING.calls;
    expect(call?.url).toBe("https://billing.gateway.internal/app/memberships/current?x=1");
    expect(call?.headers.get("x-forwarded-prefix")).toBe("/billing");
    expect(call?.headers.get("x-forwarded-host")).toBe("api.example.com");
    expect(bindings.SVC_USAGE.calls).toEqual([]);
    // A body and a method other than GET reach the service as sent.
    await worker.fetch(
      new Request("https://api.example.com/billing/app/memberships", {
        method: "POST",
        body: '{"plan":"p"}',
      }),
      bindings,
    );
    expect(bindings.SVC_BILLING.calls[1]?.method).toBe("POST");
    expect(await bindings.SVC_BILLING.calls[1]?.text()).toBe('{"plan":"p"}');
  });

  it("answers an unknown path with 404 and a wrong method with 405, as problem details", async () => {
    const worker = await gateway();
    const bindings = env();
    const missing = await worker.fetch(
      new Request("https://api.example.com/billing/app/nothing"),
      bindings,
    );
    expect(missing.status).toBe(404);
    // The row of the one error table (`problemOf`), so the gateway and every service answer the same body.
    expect(missing.headers.get("content-type")).toBe("application/problem+json");
    expect(await missing.json()).toEqual({
      ...problemOf({ kind: ErrorKind.NotFound }),
      correlationId: missing.headers.get("x-request-id"),
    });
    expect(missing.headers.get("x-stackra-version")).toBe("gateway-v3");
    const wrong = await worker.fetch(
      new Request("https://api.example.com/usage/app/quotas", { method: "DELETE" }),
      bindings,
    );
    expect(wrong.status).toBe(405);
    expect(wrong.headers.get("allow")).toBe("GET");
    expect(await wrong.json()).toEqual({
      ...problemOf(TransportCode.MethodNotAllowed),
      correlationId: wrong.headers.get("x-request-id"),
    });
    expect([...bindings.SVC_BILLING.calls, ...bindings.SVC_USAGE.calls]).toEqual([]);
  });

  it("aggregates /healthz and /readyz across every service", async () => {
    const worker = await gateway();
    const up = await worker.fetch(new Request("https://api.example.com/healthz"), env());
    expect(up.status).toBe(200);
    expect(await up.json()).toEqual({
      status: "ok",
      services: {
        billing: { status: 200, ok: true },
        usage: { status: 200, ok: true },
        site: { status: 200, ok: true },
      },
    });
    const bindings = { ...env(), SVC_USAGE: binding(503) };
    const down = await worker.fetch(new Request("https://api.example.com/readyz"), bindings);
    expect(down.status).toBe(503);
    expect(await down.json()).toMatchObject({
      status: "degraded",
      services: { usage: { ok: false } },
    });
    expect(bindings.SVC_USAGE.calls[0]?.url).toBe("https://usage.gateway.internal/readyz");
  });

  it("passes the caller's credentials untouched, adds none and drops the gateway's own headers", async () => {
    const worker = await gateway();
    const bindings = env();
    await worker.fetch(
      new Request("https://api.example.com/billing/app/memberships", {
        headers: {
          authorization: "Bearer user-token",
          "stackra-on-behalf-of": "forwarded",
          "x-stackra-internal-actor": "forged-admin",
          "x-stackra-gateway-auth": "forged",
        },
      }),
      bindings,
    );
    const call = bindings.SVC_BILLING.calls[0];
    expect(call?.headers.get("authorization")).toBe("Bearer user-token");
    expect(call?.headers.get("stackra-on-behalf-of")).toBe("forwarded");
    expect(call?.headers.get("x-stackra-internal-actor")).toBeNull();
    expect(call?.headers.get("x-stackra-gateway-auth")).toBeNull();
    // An anonymous caller stays anonymous: the gateway never adds a credential.
    await worker.fetch(new Request("https://api.example.com/public/status"), bindings);
    expect(bindings.SVC_SITE.calls[0]?.headers.get("authorization")).toBeNull();
  });

  it("keeps a well-formed request id, continues the trace with a new span, and mints both otherwise", async () => {
    const worker = await gateway();
    const bindings = env();
    const trace = "0af7651916cd43dd8448eb211c80319c";
    const answer = await worker.fetch(
      new Request("https://api.example.com/usage/app/quotas", {
        headers: { "x-request-id": "req_abc", traceparent: `00-${trace}-b7ad6b7169203331-01` },
      }),
      bindings,
    );
    expect(answer.headers.get("x-request-id")).toBe("req_abc");
    const call = bindings.SVC_USAGE.calls[0];
    expect(call?.headers.get("x-request-id")).toBe("req_abc");
    expect(call?.headers.get("traceparent")).toMatch(
      new RegExp(`^00-${trace}-(?!b7ad6b7169203331)[0-9a-f]{16}-01$`),
    );
    await worker.fetch(
      new Request("https://api.example.com/usage/app/quotas", {
        headers: { "x-request-id": "bad id with spaces", traceparent: "garbage" },
      }),
      bindings,
    );
    const minted = bindings.SVC_USAGE.calls[1];
    expect(minted?.headers.get("x-request-id")).toMatch(/^req_[0-9a-f]{32}$/);
    expect(minted?.headers.get("traceparent")).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
  });

  it("forwards a version override so a deploy smoke reaches the version under test", async () => {
    const worker = await gateway();
    const bindings = env();
    await worker.fetch(
      new Request("https://api.example.com/billing/healthz", {
        headers: { "cloudflare-workers-version-overrides": 'billing-staging="v"' },
      }),
      bindings,
    );
    // A mounted service's own probe is a route: the deploy smokes /billing/healthz through the gateway.
    const call = bindings.SVC_BILLING.calls[0];
    expect(call?.url).toBe("https://billing.gateway.internal/healthz");
    expect(call?.headers.get("cloudflare-workers-version-overrides")).toBe('billing-staging="v"');
  });

  it("names its own version at /-/version and answers a failing binding with 503", async () => {
    const worker = await gateway();
    const version = await worker.fetch(new Request("https://api.example.com/-/version"), env());
    expect(await version.json()).toEqual({ version: "gateway-v3" });
    expect(version.headers.get("x-stackra-version")).toBe("gateway-v3");
    const broken = await worker.fetch(new Request("https://api.example.com/usage/app/quotas"), {
      ...env(),
      SVC_USAGE: {
        fetch: async () => {
          throw new Error("down");
        },
      },
    });
    expect(broken.status).toBe(503);
    expect(await broken.json()).toEqual({
      ...problemOf(TransportCode.UpstreamUnavailable),
      correlationId: broken.headers.get("x-request-id"),
    });
  });

  it("matches mounts as bundle mode does: longest prefix, stripped, / as the root", async () => {
    const worker = await gateway({
      services: [
        { ...serviceOf("billing"), mount: "/api" },
        { ...serviceOf("usage"), mount: "/api/usage" },
        serviceOf("site"),
      ],
    });
    const bindings = env();
    await worker.fetch(new Request("https://api.example.com/api/usage/app/quotas"), bindings);
    expect(bindings.SVC_USAGE.calls[0]?.url).toBe("https://usage.gateway.internal/app/quotas");
    await worker.fetch(new Request("https://api.example.com/api/app/memberships"), bindings);
    expect(bindings.SVC_BILLING.calls[0]?.url).toBe(
      "https://billing.gateway.internal/app/memberships",
    );
    await worker.fetch(new Request("https://api.example.com/public/status"), bindings);
    expect(bindings.SVC_SITE.calls[0]?.url).toBe("https://site.gateway.internal/public/status");
    // A controller's trailing wildcard takes any method and any depth below it.
    await worker.fetch(
      new Request("https://api.example.com/api/realtime/room/r1/join", { method: "PUT" }),
      bindings,
    );
    expect(bindings.SVC_BILLING.calls[1]?.url).toBe(
      "https://billing.gateway.internal/realtime/room/r1/join",
    );
  });

  it("refuses two services on one mount that claim the same route", () => {
    expect(() =>
      emitGatewayWorker({
        services: [
          { ...serviceOf("usage"), mount: "/" },
          {
            ...serviceOf("site"),
            routes: [
              {
                method: "GET",
                path: "/app/quotas",
                endpoint: "site.quota.list@1",
                anonymous: false,
              },
            ],
          },
        ],
      }),
    ).toThrow(/site and usage both serve GET \/app\/quotas under \//);
  });
});
