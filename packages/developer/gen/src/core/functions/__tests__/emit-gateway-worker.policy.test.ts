/**
 * Stackra file contract:
 * Purpose: unit tests of the policy `emitGatewayWorker` writes into the product API gateway (STA-3827, phase 2),
 *          running the module against fake services:
 *          - auth: in `verify` mode a protected route with no credential is 401 and no service is called; a credential
 *            goes once to the verifier's `POST /-/gateway/admit`, signed (HMAC-SHA256 over the label, timestamp,
 *            nonce, method, path and body, under the newest `STACKRA_EDGE_SIGNING_KEYS` key, the format
 *            @stackra/app's `signGatewayMessage` fixes), and the verified caller is signed onto the forwarded call
 *            over its method, path and caller; the verifier's 401 or 403 comes back as `request_refused`, a verifier
 *            that throws or a missing key is 503; a public route is never sent to the verifier; `passthrough` (the
 *            default) never admits;
 *          - rate limits: the route's limit (its endpoint's over its service's over the gateway's) goes to the
 *            admission, and a spent bucket is 429 `rate_limited` with `Retry-After` and `RateLimit-*`;
 *          - body limits: a body over the cap is 413 by `Content-Length` or by reading, one under it is forwarded;
 *          - CORS: with origins in the environment a preflight is answered by the gateway (204 for an allowed origin,
 *            403 `origin_not_allowed` otherwise) and an answer carries the gateway's CORS headers, the service's
 *            dropped; with none the preflight passes to the service as before;
 *          - telemetry: one JSON log line per request with ids, route template and status and no credential or
 *            query; with a collector, per-endpoint metrics and the gateway span are sent as OTLP/JSON once due,
 *            continuing the caller's trace;
 *          - plan checks: a verifier that is not routed, an endpoint limit naming no route and an out-of-range limit
 *            are refused.
 * Boundary: test only; the module is written to a temporary folder and imported, bindings are plain objects, the
 *           collector is a stubbed global `fetch`, and signatures are recomputed with node:crypto.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-09); ADR 0209 (amendment of
 *                     2026-12-09); STA-3827.
 */
import { createHmac } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { describe, expect, it } from "@stackra/testing";
import { afterEach, vi } from "vitest";

import { emitGatewayWorker } from "#core/functions/emit-gateway-worker.function";
import type { GatewayWorkerPlan } from "#core/types/gateway-worker-plan.type";

const PROBES = { health: "/healthz", ready: "/readyz" };
const KEY = "newest-key";
const USER = { kind: "user", id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w3" };

/** Billing (protected and public routes) and usage, with every policy part set. */
const PLAN: GatewayWorkerPlan = {
  services: [
    {
      member: "billing",
      mount: "/billing",
      binding: "SVC_BILLING",
      probes: PROBES,
      routes: [
        {
          method: "POST",
          path: "/invoices",
          endpoint: "billing.invoice.create@1",
          anonymous: false,
        },
        {
          method: "GET",
          path: "/invoices/:id",
          endpoint: "billing.invoice.show@1",
          anonymous: false,
        },
        { method: "GET", path: "/public/plans", endpoint: "billing.plan.list@1", anonymous: true },
      ],
      limits: { bodyBytes: 64 },
      endpoints: {
        "POST /invoices": { rateLimit: { requests: 10, windowSeconds: 60, per: "caller" } },
      },
    },
    {
      member: "usage",
      mount: "/usage",
      binding: "SVC_USAGE",
      probes: PROBES,
      routes: [
        { method: "GET", path: "/quotas", endpoint: "usage.quota.list@1", anonymous: false },
      ],
    },
  ],
  auth: { mode: "verify", verifier: "usage" },
  telemetry: { metrics: true, traces: true, logs: true, logSampleRate: 1 },
  cors: {
    methods: ["GET", "POST"],
    headers: ["authorization", "content-type"],
    exposeHeaders: ["x-request-id"],
    credentials: true,
    maxAgeSeconds: 600,
  },
  limits: { rateLimit: { requests: 1000, windowSeconds: 60, per: "client" } },
};

type Gateway = {
  fetch: (
    request: Request,
    env: Record<string, unknown>,
    ctx?: { waitUntil: (work: Promise<unknown>) => void },
  ) => Promise<Response>;
};

/** The gateway module of `plan`, written and imported (a fresh module, so its telemetry state is its own). */
async function gateway(plan: GatewayWorkerPlan = PLAN): Promise<Gateway> {
  const folder = mkdtempSync(join(tmpdir(), "stackra-gateway-policy-"));
  const file = join(folder, "worker.mjs");
  writeFileSync(file, emitGatewayWorker(plan).content);
  return ((await import(/* @vite-ignore */ pathToFileURL(file).href)) as { default: Gateway })
    .default;
}

/** A fake service binding that records each call and its body, and answers with `answer`. */
function service(
  answer: (request: Request) => Response | Promise<Response> = () => Response.json({ ok: true }),
) {
  const calls: { request: Request; body: string }[] = [];
  return {
    calls,
    fetch: async (request: Request) => {
      calls.push({ request, body: request.body === null ? "" : await request.clone().text() });
      return answer(request);
    },
  };
}

/** A verifier that admits `caller`, or answers `status`. */
function verifier(admitted: unknown = { caller: { actor: USER } }, status = 200) {
  return service((request) =>
    new URL(request.url).pathname === "/-/gateway/admit"
      ? Response.json(admitted, { status })
      : Response.json({ ok: true }),
  );
}

/** The bindings of the gateway, with both services and the signing keys (newest first). */
function env(extra: Record<string, unknown> = {}) {
  return {
    SVC_BILLING: service(),
    SVC_USAGE: verifier(),
    STACKRA_EDGE_SIGNING_KEYS: `${KEY}, older-key`,
    ...extra,
  };
}

/** The first element of `rows`, failing the test when there is none. */
function first<T>(rows: readonly T[]): T {
  const [row] = rows;
  if (row === undefined) throw new Error("expected at least one call");
  return row;
}

/** A GET of a protected billing route carrying a bearer. */
const protectedCall = (): Request =>
  new Request("https://api.test/billing/invoices/inv_1", {
    headers: { authorization: "Bearer t" },
  });

/** The base64url HMAC-SHA256 of the fields joined by newlines: @stackra/app's `signGatewayMessage`. */
const mac = (fields: string[], secret = KEY): string =>
  createHmac("sha256", secret).update(fields.join("\n")).digest("base64url");

/** The fields a gateway signature covers, read back from a signed request. */
function signedFields(request: Request, label: string, path: string, payload: string): string[] {
  return [
    label,
    request.headers.get("x-stackra-gateway-timestamp") ?? "",
    request.headers.get("x-stackra-gateway-nonce") ?? "",
    request.method,
    path,
    payload,
  ];
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("emitGatewayWorker policy: auth", () => {
  it("refuses a protected route with no credential, calling no service", async () => {
    const bindings = env();
    const answer = await (
      await gateway()
    ).fetch(new Request("https://api.test/billing/invoices/inv_1"), bindings);
    expect(answer.status).toBe(401);
    expect(await answer.json()).toEqual({
      code: "request_refused",
      category: "unauthenticated",
      retryable: false,
      correlationId: answer.headers.get("x-request-id"),
    });
    expect(bindings.SVC_BILLING.calls).toHaveLength(0);
    expect(bindings.SVC_USAGE.calls).toHaveLength(0);
  });

  it("verifies once at the verifier, signed, and signs the caller onto the forwarded call", async () => {
    const bindings = env();
    const answer = await (
      await gateway()
    ).fetch(
      new Request("https://api.test/billing/invoices/inv_1?expand=lines", {
        headers: { authorization: "Bearer user-token", origin: "https://app.test" },
      }),
      bindings,
    );
    expect(answer.status).toBe(200);
    const admission = first(bindings.SVC_USAGE.calls);
    expect(new URL(admission.request.url).pathname).toBe("/-/gateway/admit");
    expect(JSON.parse(admission.body)).toMatchObject({
      credentials: { authorization: "Bearer user-token", origin: "https://app.test" },
    });
    expect(admission.request.headers.get("x-stackra-gateway-signature")).toBe(
      mac(
        signedFields(
          admission.request,
          "stackra-gateway-admit-v1",
          "/-/gateway/admit",
          admission.body,
        ),
      ),
    );
    const forwarded = first(bindings.SVC_BILLING.calls).request;
    const payload = forwarded.headers.get("x-stackra-gateway-actor") ?? "";
    expect(JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))).toEqual({
      actor: USER,
    });
    expect(forwarded.headers.get("x-stackra-gateway-signature")).toBe(
      mac(
        signedFields(
          forwarded,
          "stackra-gateway-actor-v1",
          "/invoices/inv_1?expand=lines",
          payload,
        ),
      ),
    );
    // the credential still travels, for the services' own onward calls (ADR 0209, 2026-11-07)
    expect(forwarded.headers.get("authorization")).toBe("Bearer user-token");
  });

  it("answers the verifier's 401 and 403 as request_refused", async () => {
    for (const status of [401, 403]) {
      const bindings = env({ SVC_USAGE: verifier({ code: "request_refused" }, status) });
      const answer = await (
        await gateway()
      ).fetch(
        new Request("https://api.test/billing/invoices/inv_1", {
          headers: { authorization: "Bearer bad" },
        }),
        bindings,
      );
      expect(answer.status).toBe(status);
      expect(((await answer.json()) as { code: string }).code).toBe("request_refused");
      expect(bindings.SVC_BILLING.calls).toHaveLength(0);
    }
  });

  it("answers 503 when the verifier throws or no signing key is set", async () => {
    const broken = env({
      SVC_USAGE: {
        fetch: () => Promise.reject(new Error("down")),
      },
    });
    expect((await (await gateway()).fetch(protectedCall(), broken)).status).toBe(503);
    const unkeyed = env({ STACKRA_EDGE_SIGNING_KEYS: undefined });
    const answer = await (await gateway()).fetch(protectedCall(), unkeyed);
    expect(answer.status).toBe(503);
    expect(((await answer.json()) as { code: string }).code).toBe("upstream_unavailable");
  });

  it("never sends a public route's call to the verifier for auth", async () => {
    // no gateway-wide rate limit, so nothing at all needs an admission on the public route
    const { limits: _dropped, ...noLimits } = PLAN;
    const bindings = env();
    const answer = await (
      await gateway(noLimits)
    ).fetch(
      new Request("https://api.test/billing/public/plans", {
        headers: { authorization: "Bearer maybe" },
      }),
      bindings,
    );
    expect(answer.status).toBe(200);
    expect(bindings.SVC_USAGE.calls).toHaveLength(0);
    expect(
      bindings.SVC_BILLING.calls[0]?.request.headers.get("x-stackra-gateway-actor"),
    ).toBeNull();
  });

  it("passes credentials through without an admission in passthrough mode", async () => {
    const { auth: _auth, limits: _limits, ...plan } = PLAN;
    const bindings = env();
    const answer = await (
      await gateway({
        ...plan,
        services: plan.services.map(({ endpoints: _e, ...rest }) => rest),
      })
    ).fetch(new Request("https://api.test/billing/invoices/inv_1"), bindings);
    expect(answer.status).toBe(200);
    expect(bindings.SVC_USAGE.calls).toHaveLength(0);
  });
});

describe("emitGatewayWorker policy: limits", () => {
  it("sends the endpoint's rate limit to the admission and answers a spent bucket with 429", async () => {
    const bindings = env({
      SVC_USAGE: verifier({
        limited: { key: "billing:POST /invoices", capacity: 10, retryAfterMs: 2500 },
      }),
    });
    const answer = await (
      await gateway()
    ).fetch(
      new Request("https://api.test/billing/invoices", {
        method: "POST",
        headers: { authorization: "Bearer t", "cf-connecting-ip": "203.0.113.7" },
        body: "{}",
      }),
      bindings,
    );
    expect(answer.status).toBe(429);
    expect(answer.headers.get("retry-after")).toBe("3");
    expect(answer.headers.get("ratelimit-limit")).toBe("10");
    expect(answer.headers.get("ratelimit-remaining")).toBe("0");
    expect(((await answer.json()) as { code: string }).code).toBe("rate_limited");
    expect(JSON.parse(bindings.SVC_USAGE.calls[0]?.body ?? "").limits).toEqual([
      {
        key: "billing:POST /invoices",
        capacity: 10,
        tokensPerSecond: 10 / 60,
        perCaller: true,
        client: "203.0.113.7",
      },
    ]);
    expect(bindings.SVC_BILLING.calls).toHaveLength(0);
  });

  it("counts a route with no limit of its own under the gateway's", async () => {
    const bindings = env({ SVC_USAGE: verifier({ caller: { actor: USER } }) });
    await (
      await gateway()
    ).fetch(
      new Request("https://api.test/usage/quotas", { headers: { authorization: "Bearer t" } }),
      bindings,
    );
    expect(JSON.parse(bindings.SVC_USAGE.calls[0]?.body ?? "").limits[0]).toMatchObject({
      key: "gateway",
      capacity: 1000,
      perCaller: false,
    });
  });

  it("answers a body over the cap with 413, by Content-Length or by reading, and forwards one under it", async () => {
    const worker = await gateway();
    const declared = env();
    const big = await worker.fetch(
      new Request("https://api.test/billing/invoices", {
        method: "POST",
        headers: { authorization: "Bearer t", "content-length": "65" },
        body: "x".repeat(65),
      }),
      declared,
    );
    expect(big.status).toBe(413);
    expect(((await big.json()) as { code: string }).code).toBe("payload_too_large");
    expect(declared.SVC_USAGE.calls).toHaveLength(0);
    const streamed = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("y".repeat(40)));
        controller.enqueue(new TextEncoder().encode("y".repeat(40)));
        controller.close();
      },
    });
    const chunked = await worker.fetch(
      new Request("https://api.test/billing/invoices", {
        method: "POST",
        headers: { authorization: "Bearer t" },
        body: streamed,
        duplex: "half",
      } as RequestInit),
      env(),
    );
    expect(chunked.status).toBe(413);
    const fits = env();
    const small = await worker.fetch(
      new Request("https://api.test/billing/invoices", {
        method: "POST",
        headers: { authorization: "Bearer t" },
        body: '{"total":10}',
      }),
      fits,
    );
    expect(small.status).toBe(200);
    expect(fits.SVC_BILLING.calls[0]?.body).toBe('{"total":10}');
  });
});

describe("emitGatewayWorker policy: CORS", () => {
  const origins = { STACKRA_GATEWAY_CORS_ORIGINS: "https://app.test, https://*.figentra.com" };

  it("answers a preflight from an allowed origin with 204 and the configured CORS", async () => {
    const bindings = env(origins);
    const answer = await (
      await gateway()
    ).fetch(
      new Request("https://api.test/billing/invoices", {
        method: "OPTIONS",
        headers: {
          origin: "https://console.figentra.com",
          "access-control-request-method": "POST",
        },
      }),
      bindings,
    );
    expect(answer.status).toBe(204);
    expect(answer.headers.get("access-control-allow-origin")).toBe("https://console.figentra.com");
    expect(answer.headers.get("access-control-allow-credentials")).toBe("true");
    expect(answer.headers.get("access-control-allow-methods")).toBe("GET, POST");
    expect(answer.headers.get("access-control-allow-headers")).toBe("authorization, content-type");
    expect(answer.headers.get("access-control-max-age")).toBe("600");
    expect(bindings.SVC_BILLING.calls).toHaveLength(0);
  });

  it("refuses a preflight from another origin with 403 origin_not_allowed", async () => {
    const answer = await (
      await gateway()
    ).fetch(
      new Request("https://api.test/billing/invoices", {
        method: "OPTIONS",
        headers: { origin: "https://evil.test", "access-control-request-method": "POST" },
      }),
      env(origins),
    );
    expect(answer.status).toBe(403);
    expect(((await answer.json()) as { code: string }).code).toBe("origin_not_allowed");
  });

  it("puts its own CORS on an answer to an allowed origin and drops the service's for another", async () => {
    const leaky = service(() =>
      Response.json({ ok: true }, { headers: { "access-control-allow-origin": "*" } }),
    );
    const worker = await gateway();
    const allowed = await worker.fetch(
      new Request("https://api.test/billing/public/plans", {
        headers: { origin: "https://app.test" },
      }),
      env({ ...origins, SVC_BILLING: leaky }),
    );
    expect(allowed.headers.get("access-control-allow-origin")).toBe("https://app.test");
    expect(allowed.headers.get("access-control-expose-headers")).toBe("x-request-id");
    expect(allowed.headers.get("vary")).toContain("Origin");
    const other = await worker.fetch(
      new Request("https://api.test/billing/public/plans", {
        headers: { origin: "https://evil.test" },
      }),
      env({ ...origins, SVC_BILLING: leaky }),
    );
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("passes a preflight to the service when the environment allows no origin", async () => {
    const bindings = env();
    await (
      await gateway()
    ).fetch(
      new Request("https://api.test/billing/invoices", {
        method: "OPTIONS",
        headers: { origin: "https://app.test", "access-control-request-method": "POST" },
      }),
      bindings,
    );
    expect(bindings.SVC_BILLING.calls).toHaveLength(1);
  });
});

describe("emitGatewayWorker policy: telemetry", () => {
  it("logs one JSON line per request with ids, route template and status, never a credential or query", async () => {
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: unknown) => {
      lines.push(String(line));
    });
    await (
      await gateway()
    ).fetch(
      new Request("https://api.test/billing/invoices/inv_1?token=secret-query", {
        headers: { authorization: "Bearer very-secret", "x-request-id": "req-abc" },
      }),
      env(),
    );
    expect(lines).toHaveLength(1);
    const line = JSON.parse(lines[0] ?? "") as Record<string, unknown>;
    expect(line).toMatchObject({
      msg: "gateway.request",
      requestId: "req-abc",
      method: "GET",
      route: "/billing/invoices/:id",
      service: "billing",
      endpoint: "billing.invoice.show@1",
      status: 200,
      actorKind: "user",
    });
    expect(lines[0]).not.toContain("very-secret");
    expect(lines[0]).not.toContain("secret-query");
    expect(lines[0]).not.toContain("inv_1");
  });

  it("sends per-endpoint metrics and the gateway span to the collector once due", async () => {
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    const sent: { url: string; body: unknown; headers: Headers }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        sent.push({ url, body: JSON.parse(String(init.body)), headers: new Headers(init.headers) });
        return new Response(null, { status: 200 });
      }),
    );
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T10:00:00Z"));
    const worker = await gateway();
    const bindings = env({
      OTEL_EXPORTER_OTLP_ENDPOINT: "https://otel.test/",
      OTEL_EXPORTER_OTLP_HEADERS: "authorization=Basic%20abc",
      OTEL_SERVICE_NAME: "billing-gateway-staging",
    });
    const waits: Promise<unknown>[] = [];
    const ctx = { waitUntil: (work: Promise<unknown>) => void waits.push(work) };
    const traceparent = "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01";
    await worker.fetch(
      new Request("https://api.test/billing/public/plans", { headers: { traceparent } }),
      bindings,
      ctx,
    );
    // not due yet: nothing sent
    expect(sent).toHaveLength(0);
    vi.setSystemTime(new Date("2026-12-09T10:00:11Z"));
    await worker.fetch(new Request("https://api.test/nowhere"), bindings, ctx);
    await Promise.all(waits);
    const metrics = sent.find((row) => row.url === "https://otel.test/v1/metrics");
    const traces = sent.find((row) => row.url === "https://otel.test/v1/traces");
    expect(metrics?.headers.get("authorization")).toBe("Basic abc");
    const names = JSON.stringify(metrics?.body);
    expect(names).toContain("stackra.gateway.requests");
    expect(names).toContain("stackra.gateway.request.duration_ms");
    expect(names).toContain("/billing/public/plans");
    expect(names).toContain("billing-gateway-staging");
    if (traces === undefined) throw new Error("no spans were sent");
    const spans = (
      traces.body as {
        resourceSpans: {
          scopeSpans: { spans: { traceId: string; parentSpanId?: string; name: string }[] }[];
        }[];
      }
    ).resourceSpans[0]?.scopeSpans[0]?.spans;
    expect(spans?.[0]).toMatchObject({
      traceId: "0af7651916cd43dd8448eb211c80319c",
      parentSpanId: "b7ad6b7169203331",
      name: "GET /billing/public/plans",
    });
    expect(spans?.[1]?.name).toBe("GET unmatched");
  });
});

describe("emitGatewayWorker policy: plan checks", () => {
  it("refuses a verifier that is not routed, an endpoint limit naming no route and a bad limit", () => {
    expect(() =>
      emitGatewayWorker({ ...PLAN, auth: { mode: "verify", verifier: "nobody" } }),
    ).toThrow(/verifier "nobody" is not a routed service/);
    const billing = first(PLAN.services);
    const usage = first(PLAN.services.slice(1));
    expect(() =>
      emitGatewayWorker({
        ...PLAN,
        services: [{ ...billing, endpoints: { "DELETE /invoices": { bodyBytes: 10 } } }, usage],
      }),
    ).toThrow(/limits "DELETE \/invoices", which is none of its routes/);
    expect(() => emitGatewayWorker({ ...PLAN, limits: { bodyBytes: 0 } })).toThrow(/bodyBytes/);
    expect(() =>
      emitGatewayWorker({
        ...PLAN,
        limits: { rateLimit: { requests: 1, windowSeconds: 0, per: "client" } },
      }),
    ).toThrow(/rate limit/);
  });
});
