/**
 * Stackra file contract:
 * Purpose: `GATEWAY_WORKER_SOURCE`, the code of a product's API gateway Worker (STA-3827), written by
 *          `emitGatewayWorker` below the route table and policy it reads (`const TABLE = …`). Modelled on the API
 *          gateway Encore runs for the Node target: one public host, every service behind it. Per request, in order:
 *          1. the request id (a well-formed inbound `x-request-id`, else a new `req_…`) and the W3C trace context (an
 *             inbound `traceparent` continued with a new span id for the gateway's hop, else a new trace);
 *          2. the gateway's own routes, GET or HEAD only: `/-/version` (its version id), `/healthz` and `/readyz` (each
 *             service's probe through its binding, 200 only when every one answers 2xx, else 503, with each service's
 *             status), and `/openapi.json` (an index of each service's document under its mount);
 *          3. a CORS preflight, answered here when the environment allows origins (`STACKRA_GATEWAY_CORS_ORIGINS`):
 *             204 with the configured methods, headers and max age for an allowed origin, 403 `origin_not_allowed`
 *             otherwise; with no origins it passes to the service, whose CORS answers it;
 *          4. the service whose mount is the longest prefix of the path (the Workers for Platforms bundle rule), the
 *             mount stripped; then its route by method and path, most specific first as the service's own table
 *             matches (a literal segment before `:param`, before a trailing `/*`). No route for the path is a 404
 *             `not_found`, a route for the path but not the method is a 405 `method_not_allowed` with `Allow`;
 *          5. the route's limits (its endpoint's, else its service's, else the gateway's): a body over `bodyBytes` is
 *             a 413 `payload_too_large` (by `Content-Length`, else read up to the cap);
 *          6. the admission, when the route needs one: with `auth.mode: verify` a route not marked anonymous needs a
 *             credential (`Authorization` or `Stackra-On-Behalf-Of`, else 401 `request_refused`), and a route with a
 *             rate limit needs a token. The gateway asks the `auth.verifier` service once, at its internal
 *             `POST /-/gateway/admit`, signed with the newest `STACKRA_EDGE_SIGNING_KEYS` key; the service verifies
 *             the credential with its own `CallAuthenticator` and takes the token from its `RateLimitStore`. A refused
 *             credential is 401 (or the service's 403), a spent bucket 429 `rate_limited` with `Retry-After` and
 *             `RateLimit-*`, and a verifier that cannot answer 503 `upstream_unavailable`;
 *          7. the call, through the service binding: the method, body and headers as sent (the caller's
 *             `Authorization`, cookies and `Stackra-On-Behalf-Of` untouched), less every `x-stackra-gateway-*` and
 *             `x-stackra-internal-*` header a caller sent (only the gateway may set them), plus the request id, the
 *             trace context and `x-forwarded-host`, `-proto` and `-prefix`, and, for a verified caller, that caller
 *             signed over the method, path and caller (`x-stackra-gateway-actor`, `-timestamp`, `-nonce`,
 *             `-signature`), which the service's edge guard checks before it runs the call as that caller. A
 *             `Cloudflare-Workers-Version-Overrides` header is forwarded, so a deploy smoke reaches the service
 *             version under test; the service's answer, its `x-stackra-version` included, comes back as it is, with
 *             the request id added and, for an allowed origin, the gateway's CORS headers. A binding that throws is a
 *             503 `upstream_unavailable`;
 *          8. the record of the request, after the answer: per-endpoint metrics (`stackra.gateway.requests`,
 *             `stackra.gateway.request.duration_ms` and `stackra.gateway.errors` for a 5xx, by service, method, route
 *             template, status and status class) and one server span continuing the caller's trace, both as OTLP/JSON
 *             to `OTEL_EXPORTER_OTLP_ENDPOINT` (the `@stackra/logger` drivers' protocol, with delta temporality, sent
 *             through `waitUntil` at most every ten seconds per isolate or once 200 series or 100 spans wait), and one
 *             JSON log line (`gateway.request`: ids, method, route template, service, endpoint, status, duration, the
 *             refusal code) on the console, which Workers Logs keeps. A 4xx or 5xx is always logged; a success by
 *             `logSampleRate`.
 *          Every error answer is the Stackra error envelope (`code`, `category`, `retryable`, `correlationId`) with
 *          `Cache-Control: no-store`, and every answer the gateway writes names its version in `x-stackra-version`.
 * Boundary: plain JavaScript (an ES module with no import), so wrangler bundles it as it is and a test imports it
 *           directly. Reads only its bindings: one per service, `CF_VERSION_METADATA`, the vars Runway renders
 *           (`STACKRA_GATEWAY_CORS_ORIGINS`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SERVICE_NAME`, `STACKRA_ENVIRONMENT`)
 *           and the secrets `STACKRA_EDGE_SIGNING_KEYS` and `OTEL_EXPORTER_OTLP_HEADERS`. Never logs or records a
 *           credential, a cookie, a body, a query string or a key; metrics and spans carry route templates, never raw
 *           paths. A lost telemetry send loses only that batch: the request is never failed by it.
 * Runtime: worker
 * Governing contract: ADR 0542 (amendment of 2026-12-09); ADR 0209 (amendment of 2026-12-09: auth at the gateway);
 *                     ADR 0140 (the error envelope); ADR 0184 (OTLP); ADR 0217 (the `RateLimit-*` headers);
 *                     ADR 0437 (decision 4: the signing keys); STA-3827; STA-3622 (mounts).
 */

/** The gateway's code, after `const TABLE = { services: [...], ... };`. */
export const GATEWAY_WORKER_SOURCE = String.raw`
/** The header every Stackra Worker names its running version in, and the gateway's version route. */
const VERSION_HEADER = "x-stackra-version";
const VERSION_ROUTE = "/-/version";
/** How long one service probe may take before it counts as down. */
const PROBE_TIMEOUT_MS = 5000;
/** A request id the gateway keeps: short, URL-safe; anything else is replaced. */
const REQUEST_ID = /^[A-Za-z0-9._:-]{1,128}$/;
/** A W3C traceparent (version 00) with a trace id and parent id that are not all zeros. */
const TRACEPARENT = /^00-(?!0{32})([0-9a-f]{32})-(?!0{16})([0-9a-f]{16})-([0-9a-f]{2})$/;
/** Headers only the gateway may set: a caller's copies are dropped. */
const OWN_HEADER = /^x-stackra-(?:gateway|internal)-/;
/** The gateway-to-service contract (@stackra/app's GATEWAY_CALL and GatewayHeader; the gen tests pin both). */
const ADMIT_ROUTE = "/-/gateway/admit";
const LABEL_ACTOR = "stackra-gateway-actor-v1";
const LABEL_ADMIT = "stackra-gateway-admit-v1";
const GATEWAY_HEADER = {
  actor: "x-stackra-gateway-actor",
  timestamp: "x-stackra-gateway-timestamp",
  nonce: "x-stackra-gateway-nonce",
  signature: "x-stackra-gateway-signature",
};
/** The secret the gateway signs with (the services' edge signing keys, newest first, comma-separated). */
const SIGNING_KEYS = "STACKRA_EDGE_SIGNING_KEYS";
/** The latency bucket bounds, in milliseconds: @stackra/logger's HISTOGRAM_BOUNDS. */
const BOUNDS = [0, 5, 10, 25, 50, 75, 100, 250, 500, 750, 1000, 2500, 5000, 7500, 10000];
/** When the isolate sends what it recorded: every ten seconds, or sooner once this much waits. */
const FLUSH_MS = 10000;
const MAX_SERIES = 200;
const MAX_SPANS = 100;
/** The gateway's policy, each part optional (a plan without it writes the first phase's gateway). */
const AUTH = TABLE.auth || { mode: "passthrough" };
const TELEMETRY = TABLE.telemetry || { metrics: true, traces: true, logs: true, logSampleRate: 1 };
const CORS = TABLE.cors;
const DEFAULT_LIMITS = TABLE.limits || {};

/** Lower-case hex of n random bytes. */
function hex(n) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** base64url of the bytes. */
function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** The base64url HMAC-SHA256 of the fields joined by newlines (@stackra/app's signGatewayMessage). */
async function sign(fields, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(fields.join("\n")))));
}

/** The headers of one signed message: its timestamp, a fresh nonce and the signature. */
async function signed(label, method, path, payload, secret) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = hex(16);
  const signature = await sign([label, timestamp, nonce, method.toUpperCase(), path, payload], secret);
  return {
    [GATEWAY_HEADER.timestamp]: timestamp,
    [GATEWAY_HEADER.nonce]: nonce,
    [GATEWAY_HEADER.signature]: signature,
  };
}

/** The newest signing key, or undefined when the secret is unset. */
function signingKeyOf(env) {
  const raw = env && typeof env[SIGNING_KEYS] === "string" ? env[SIGNING_KEYS] : "";
  const newest = raw.split(",").map((key) => key.trim()).find((key) => key !== "");
  return newest === undefined ? undefined : newest;
}

/** A route pattern split into segments, each scored: literal 2, :param 1, trailing * 0. */
function compile(path) {
  const parts = path.split("/").filter((part) => part !== "");
  return parts.map((part, index) => ({
    part,
    score: part === "*" && index === parts.length - 1 ? 0 : part.startsWith(":") ? 1 : 2,
  }));
}

/** Whether pattern matches the path segments. */
function matches(pattern, segments) {
  const wildcard = pattern.length > 0 && pattern[pattern.length - 1].score === 0;
  if (wildcard ? segments.length < pattern.length - 1 : segments.length !== pattern.length) return false;
  return pattern.every(
    (segment, index) =>
      segment.score !== 2 || (segments[index] !== undefined && segments[index] === segment.part),
  );
}

/** Whether a is more specific than b: the first segment that differs decides, a longer literal path next. */
function moreSpecific(a, b) {
  for (let index = 0; index < Math.min(a.length, b.length); index += 1)
    if (a[index].score !== b[index].score) return a[index].score > b[index].score;
  return a.length > b.length;
}

/** The services with their compiled routes, built once per isolate. */
const SERVICES = TABLE.services.map((service) => ({
  ...service,
  compiled: service.routes.map((route) => ({ ...route, pattern: compile(route.path) })),
}));

/** The services under the longest mount that prefixes path, with the path they see. */
function servicesFor(path) {
  let best;
  for (const service of SERVICES) {
    const mount = service.mount;
    const fits = mount === "/" || path === mount || path.startsWith(mount + "/");
    if (fits && (best === undefined || mount.length > best.length)) best = mount;
  }
  if (best === undefined) return undefined;
  const rest = best === "/" ? path : path.slice(best.length) || "/";
  return { mount: best, path: rest, services: SERVICES.filter((service) => service.mount === best) };
}

/** The route for method and path among services: { service, route }, { allow } for a wrong method, or undefined. */
function routeFor(services, method, path) {
  const segments = path.split("/").filter((part) => part !== "");
  let found;
  const allow = new Set();
  for (const service of services)
    for (const route of service.compiled) {
      if (!matches(route.pattern, segments)) continue;
      allow.add(route.method);
      const fits = route.method === "*" || route.method === method || (method === "HEAD" && route.method === "GET");
      if (fits && (found === undefined || moreSpecific(route.pattern, found.route.pattern)))
        found = { service, route };
    }
  if (found !== undefined) return found;
  return allow.size === 0 ? undefined : { allow: [...allow].sort() };
}

/** An OPTIONS preflight on a path any route of the mount knows goes to that route's service. */
function preflightRoute(mounted) {
  const segments = mounted.path.split("/").filter((part) => part !== "");
  for (const service of mounted.services)
    for (const route of service.compiled)
      if (matches(route.pattern, segments)) return { service, route };
  return undefined;
}

/** The limits of one route: its endpoint's, else its service's, else the gateway's, field by field. */
function limitsOf(service, route) {
  const endpoint = (service.endpoints || {})[route.method + " " + route.path] || {};
  const own = service.limits || {};
  return {
    bodyBytes: endpoint.bodyBytes ?? own.bodyBytes ?? DEFAULT_LIMITS.bodyBytes,
    rateLimit: endpoint.rateLimit ?? own.rateLimit ?? DEFAULT_LIMITS.rateLimit,
    // the bucket a rate limit counts in: the level that declared it
    scope:
      endpoint.rateLimit !== undefined
        ? service.member + ":" + route.method + " " + route.path
        : own.rateLimit !== undefined
          ? service.member
          : "gateway",
  };
}

/** The gateway's version id, when its version metadata binding holds one. */
function versionOf(env) {
  const id = env && env.CF_VERSION_METADATA && env.CF_VERSION_METADATA.id;
  return typeof id === "string" && id !== "" ? id : undefined;
}

/** Headers of an answer the gateway writes itself. */
function ownHeaders(context, extra) {
  const headers = new Headers(extra);
  headers.set("cache-control", "no-store");
  headers.set("x-request-id", context.requestId);
  if (context.version !== undefined) headers.set(VERSION_HEADER, context.version);
  return headers;
}

/** A JSON answer of the gateway. */
function json(context, status, body, extra) {
  const headers = ownHeaders(context, extra);
  headers.set("content-type", "application/json; charset=utf-8");
  return new Response(context.method === "HEAD" ? null : JSON.stringify(body), { status, headers });
}

/** The Stackra error envelope (ADR 0140) of one gateway refusal; its code goes on the request's record. */
function refuse(context, status, code, category, retryable, extra) {
  context.record.code = code;
  return json(context, status, { code, category, retryable, correlationId: context.requestId }, extra);
}

/** The 401 or 403 of a refused caller, saying nothing about which check failed (the services' own answer). */
function refused(context, status) {
  return refuse(context, status, "request_refused", status === 401 ? "unauthenticated" : "forbidden", false);
}

/** One service's probe at path, through its binding: { status, ok }. */
async function probe(service, env, path, context) {
  const binding = env[service.binding];
  if (binding === undefined || typeof binding.fetch !== "function") return { status: 0, ok: false };
  const timer = new Promise((resolve) => setTimeout(() => resolve({ status: 0, ok: false }), PROBE_TIMEOUT_MS));
  const call = binding
    .fetch(new Request("https://" + service.member + ".gateway.internal" + path, {
      headers: { "x-request-id": context.requestId, traceparent: context.traceparent },
    }))
    .then((answer) => ({ status: answer.status, ok: answer.ok }))
    .catch(() => ({ status: 0, ok: false }));
  return Promise.race([call, timer]);
}

/** /healthz or /readyz: every service's probe, 200 only when all answer 2xx. */
async function aggregate(env, context, which) {
  const services = {};
  const rows = await Promise.all(
    SERVICES.map(async (service) => [service.member, await probe(service, env, service.probes[which], context)]),
  );
  for (const [member, row] of rows) services[member] = row;
  const ok = rows.every(([, row]) => row.ok);
  return json(context, ok ? 200 : 503, { status: ok ? "ok" : "degraded", services });
}

/** The OpenAPI index: where each service's document sits on this host. */
function openapiIndex(context) {
  return json(context, 200, {
    services: SERVICES.map((service) => ({
      member: service.member,
      mount: service.mount,
      openapi: (service.mount === "/" ? "" : service.mount) + "/openapi.json",
    })),
  });
}

/** The request id, trace context and record of one request. */
function contextOf(request, env) {
  const inboundId = request.headers.get("x-request-id");
  const requestId = inboundId !== null && REQUEST_ID.test(inboundId) ? inboundId : "req_" + hex(16);
  const inbound = TRACEPARENT.exec(request.headers.get("traceparent") || "");
  const traceId = inbound ? inbound[1] : hex(16);
  const spanId = hex(8);
  const flags = inbound ? inbound[3] : "01";
  return {
    method: request.method,
    requestId,
    traceId,
    spanId,
    parentSpanId: inbound ? inbound[2] : undefined,
    traceparent: "00-" + traceId + "-" + spanId + "-" + flags,
    tracestate: inbound ? request.headers.get("tracestate") : null,
    version: versionOf(env),
    // what the record of the request says: the route template, the service and endpoint, a refusal's code
    record: { route: "unmatched", service: undefined, endpoint: undefined, code: undefined, degraded: false },
  };
}

/** The origins the environment allows (its STACKRA_GATEWAY_CORS_ORIGINS var), or [] for none. */
function originsOf(env) {
  const raw = env && typeof env.STACKRA_GATEWAY_CORS_ORIGINS === "string" ? env.STACKRA_GATEWAY_CORS_ORIGINS : "";
  return raw.split(",").map((origin) => origin.trim()).filter((origin) => origin !== "");
}

/** Whether origin is allowed: listed as it is, by "*", or by a "https://*.example.com" pattern. */
function allowed(origins, origin) {
  return origins.some((rule) => {
    if (rule === "*" || rule === origin) return true;
    const star = rule.indexOf("://*.");
    if (star === -1) return false;
    const scheme = rule.slice(0, star + 3);
    const suffix = rule.slice(star + 4);
    return origin.startsWith(scheme) && origin.endsWith(suffix) && origin.length > scheme.length + suffix.length;
  });
}

/** The CORS headers of an answer to origin; a credentialed answer names the origin, never "*". */
function corsHeaders(origins, origin) {
  const headers = { vary: "Origin" };
  headers["access-control-allow-origin"] = origins.includes("*") && !CORS.credentials ? "*" : origin;
  if (CORS.credentials) headers["access-control-allow-credentials"] = "true";
  return headers;
}

/** The answer to a preflight, when the environment allows origins; undefined to pass it to the service. */
function preflight(request, env, context) {
  if (CORS === undefined) return undefined;
  const origins = originsOf(env);
  if (origins.length === 0) return undefined;
  const origin = request.headers.get("origin");
  if (origin === null || request.headers.get("access-control-request-method") === null) return undefined;
  context.record.route = "preflight";
  // the gateway's own preflight answer carries its CORS already: withCors leaves it as it is
  context.preflight = true;
  if (!allowed(origins, origin)) return refuse(context, 403, "origin_not_allowed", "forbidden", false);
  const headers = ownHeaders(context, corsHeaders(origins, origin));
  headers.set("access-control-allow-methods", CORS.methods.join(", "));
  headers.set("access-control-allow-headers", CORS.headers.join(", "));
  headers.set("access-control-max-age", String(CORS.maxAgeSeconds));
  return new Response(null, { status: 204, headers });
}

/** answer with the gateway's CORS headers for an allowed origin, and none of the service's for any other. */
function withCors(request, env, answer, context) {
  if (CORS === undefined || context.preflight === true) return answer;
  const origins = originsOf(env);
  const origin = request.headers.get("origin");
  if (origins.length === 0 || origin === null) return answer;
  const response = new Response(answer.body, answer);
  for (const name of [...response.headers.keys()])
    if (name.startsWith("access-control-")) response.headers.delete(name);
  if (!allowed(origins, origin)) return response;
  for (const [name, value] of Object.entries(corsHeaders(origins, origin)))
    if (name === "vary") response.headers.append(name, value);
    else response.headers.set(name, value);
  if (CORS.exposeHeaders.length > 0)
    response.headers.set("access-control-expose-headers", CORS.exposeHeaders.join(", "));
  return response;
}

/** The body to forward under the cap: undefined for none, the stream when there is no cap, bytes when read. */
async function bodyUnder(request, cap) {
  if (request.method === "GET" || request.method === "HEAD" || request.body === null) return { body: undefined };
  if (cap === undefined) return { body: request.body };
  const declared = Number(request.headers.get("content-length") || "NaN");
  if (Number.isFinite(declared) && declared > cap) return { tooLarge: true };
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > cap) {
      await reader.cancel().catch(() => undefined);
      return { tooLarge: true };
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { body: bytes };
}

/**
 * The admission of a call by the verifier service: { caller } to forward, or { answer } to give back. Only asked when
 * the route needs a verified caller or a rate-limit token.
 */
async function admit(request, env, context, target, limits) {
  const verify = AUTH.mode === "verify" && !target.route.anonymous;
  const authorization = request.headers.get("authorization");
  const onBehalfOf = request.headers.get("stackra-on-behalf-of");
  if (verify && authorization === null && onBehalfOf === null) return { answer: refused(context, 401) };
  if (!verify && limits.rateLimit === undefined) return {};
  const verifier = SERVICES.find((service) => service.member === AUTH.verifier) || target.service;
  const binding = env[verifier.binding];
  const secret = signingKeyOf(env);
  if (secret === undefined || binding === undefined || typeof binding.fetch !== "function") {
    context.record.reason = secret === undefined ? "signing_key_missing" : "verifier_unbound";
    return { answer: refuse(context, 503, "upstream_unavailable", "unavailable", true) };
  }
  const origin = request.headers.get("origin");
  const body = {};
  if (verify)
    body.credentials = {
      ...(authorization === null ? {} : { authorization }),
      ...(onBehalfOf === null ? {} : { onBehalfOf }),
      ...(origin === null ? {} : { origin }),
    };
  if (limits.rateLimit !== undefined)
    body.limits = [
      {
        key: limits.scope,
        capacity: limits.rateLimit.requests,
        tokensPerSecond: limits.rateLimit.requests / limits.rateLimit.windowSeconds,
        perCaller: limits.rateLimit.per === "caller",
        client: request.headers.get("cf-connecting-ip") || "unknown",
      },
    ];
  const text = JSON.stringify(body);
  let answer;
  try {
    answer = await binding.fetch(
      new Request("https://" + verifier.member + ".gateway.internal" + ADMIT_ROUTE, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-request-id": context.requestId,
          traceparent: context.traceparent,
          ...(await signed(LABEL_ADMIT, "POST", ADMIT_ROUTE, text, secret)),
        },
        body: text,
      }),
    );
  } catch {
    context.record.reason = "verifier_failed";
    return { answer: refuse(context, 503, "upstream_unavailable", "unavailable", true) };
  }
  if (answer.status === 401 || answer.status === 403) return { answer: refused(context, answer.status) };
  let admitted;
  try {
    admitted = answer.ok ? await answer.json() : undefined;
  } catch {
    admitted = undefined;
  }
  if (admitted === undefined || admitted === null || typeof admitted !== "object") {
    context.record.reason = "verifier_status_" + answer.status;
    return { answer: refuse(context, 503, "upstream_unavailable", "unavailable", true) };
  }
  if (admitted.degraded === true) context.record.degraded = true;
  if (admitted.limited !== undefined) {
    const seconds = String(Math.max(1, Math.ceil(Number(admitted.limited.retryAfterMs) / 1000)));
    return {
      answer: refuse(context, 429, "rate_limited", "rate_limited", true, {
        "retry-after": seconds,
        "ratelimit-reset": seconds,
        "ratelimit-limit": String(admitted.limited.capacity),
        "ratelimit-remaining": "0",
      }),
    };
  }
  if (verify && admitted.caller === undefined) return { answer: refused(context, 401) };
  if (admitted.caller !== undefined) context.record.actorKind = admitted.caller.actor && admitted.caller.actor.kind;
  return verify ? { caller: admitted.caller, secret } : {};
}

/** The call to the target service, with the caller's headers less the gateway's own, plus the gateway's. */
async function forwarded(request, url, target, context, body, admission) {
  const headers = new Headers();
  for (const [name, value] of request.headers) if (!OWN_HEADER.test(name)) headers.append(name, value);
  headers.set("x-request-id", context.requestId);
  headers.set("traceparent", context.traceparent);
  if (context.tracestate) headers.set("tracestate", context.tracestate);
  else headers.delete("tracestate");
  headers.set("x-forwarded-host", url.host);
  headers.set("x-forwarded-proto", url.protocol.replace(":", ""));
  headers.set("x-forwarded-prefix", target.mount === "/" ? "" : target.mount);
  const path = target.path + url.search;
  if (admission.caller !== undefined) {
    // the verified caller, signed over the method and path the service receives (the edge guard checks it)
    const payload = base64url(new TextEncoder().encode(JSON.stringify(admission.caller)));
    headers.set(GATEWAY_HEADER.actor, payload);
    const proof = await signed(LABEL_ACTOR, request.method, path, payload, admission.secret);
    for (const [name, value] of Object.entries(proof)) headers.set(name, value);
  }
  if (body instanceof Uint8Array) headers.set("content-length", String(body.byteLength));
  return new Request("https://" + target.service.member + ".gateway.internal" + path, {
    method: request.method,
    headers,
    body,
    // a streamed body needs it outside workerd (Node's fetch refuses one without); workerd accepts it
    ...(body !== undefined && !(body instanceof Uint8Array) ? { duplex: "half" } : {}),
    redirect: "manual",
  });
}

/** The answer to one request, before the record and the CORS headers. */
async function route(request, env, url, context) {
  const read = request.method === "GET" || request.method === "HEAD";
  if (read && url.pathname === VERSION_ROUTE) {
    context.record.route = VERSION_ROUTE;
    return json(context, 200, { version: context.version || null });
  }
  if (read && (url.pathname === "/healthz" || url.pathname === "/readyz")) {
    context.record.route = url.pathname;
    return aggregate(env, context, url.pathname === "/healthz" ? "health" : "ready");
  }
  if (read && url.pathname === "/openapi.json") {
    context.record.route = "/openapi.json";
    return openapiIndex(context);
  }
  if (request.method === "OPTIONS") {
    const answered = preflight(request, env, context);
    if (answered !== undefined) return answered;
  }
  const mounted = servicesFor(url.pathname);
  const found =
    mounted === undefined
      ? undefined
      : request.method === "OPTIONS"
        ? preflightRoute(mounted)
        : routeFor(mounted.services, request.method, mounted.path);
  if (found === undefined) return refuse(context, 404, "not_found", "not_found", false);
  if (found.allow !== undefined)
    return refuse(context, 405, "method_not_allowed", "validation", false, { allow: found.allow.join(", ") });
  const target = { service: found.service, route: found.route, mount: mounted.mount, path: mounted.path };
  context.record.service = found.service.member;
  context.record.endpoint = found.route.endpoint;
  context.record.route = (mounted.mount === "/" ? "" : mounted.mount) + found.route.path;
  const binding = env[found.service.binding];
  if (binding === undefined || typeof binding.fetch !== "function")
    return refuse(context, 503, "upstream_unavailable", "unavailable", true);
  const limits = request.method === "OPTIONS" ? {} : limitsOf(found.service, found.route);
  const capped = await bodyUnder(request, limits.bodyBytes);
  if (capped.tooLarge === true) return refuse(context, 413, "payload_too_large", "validation", false);
  const admission = request.method === "OPTIONS" ? {} : await admit(request, env, context, target, limits);
  if (admission.answer !== undefined) return admission.answer;
  let answer;
  try {
    answer = await binding.fetch(await forwarded(request, url, target, context, capped.body, admission));
  } catch {
    return refuse(context, 503, "upstream_unavailable", "unavailable", true);
  }
  const headers = new Headers(answer.headers);
  headers.set("x-request-id", context.requestId);
  return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers });
}

/** What one isolate recorded and has not sent yet. */
const PENDING = { series: new Map(), spans: [], since: Date.now(), lastFlush: Date.now() };

/** OTLP attributes of a plain object; undefined values are left out. */
function attributesOf(values) {
  return Object.entries(values)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) =>
      typeof value === "number"
        ? { key, value: { intValue: String(value) } }
        : { key, value: { stringValue: String(value) } },
    );
}

/** The series of name and attributes, made on first use. */
function seriesOf(kind, name, attributes) {
  const key = kind + "\u0000" + name + "\u0000" + JSON.stringify(attributes);
  let series = PENDING.series.get(key);
  if (series === undefined) {
    series = { kind, name, attributes, value: 0, count: 0, min: Infinity, max: -Infinity, buckets: BOUNDS.map(() => 0).concat([0]) };
    PENDING.series.set(key, series);
  }
  return series;
}

/** The collector's base URL (OTEL_EXPORTER_OTLP_ENDPOINT), or undefined when none is set. */
function collectorOf(env) {
  const raw = env && typeof env.OTEL_EXPORTER_OTLP_ENDPOINT === "string" ? env.OTEL_EXPORTER_OTLP_ENDPOINT.trim() : "";
  if (!/^https?:\/\/[^\s]+$/.test(raw)) return undefined;
  return raw.replace(/\/+$/, "");
}

/** The collector headers of OTEL_EXPORTER_OTLP_HEADERS ("key=value,key2=value2", values URL-encoded). */
function collectorHeaders(env) {
  const headers = { "content-type": "application/json" };
  const raw = env && typeof env.OTEL_EXPORTER_OTLP_HEADERS === "string" ? env.OTEL_EXPORTER_OTLP_HEADERS : "";
  for (const pair of raw.split(",")) {
    const at = pair.indexOf("=");
    if (at <= 0) continue;
    try {
      headers[pair.slice(0, at).trim()] = decodeURIComponent(pair.slice(at + 1).trim());
    } catch {
      // a malformed value is left out, never sent half-decoded
    }
  }
  return headers;
}

/** The OTLP resource of this gateway. */
function resourceOf(env) {
  return {
    attributes: attributesOf({
      "service.name": (env && env.OTEL_SERVICE_NAME) || "stackra-gateway",
      "deployment.environment": env && env.STACKRA_ENVIRONMENT,
      "service.version": versionOf(env),
    }),
  };
}

/** Sends what the isolate recorded, then forgets it; a failed send loses that batch only. */
function flush(env, collector) {
  const now = Date.now();
  const start = String(PENDING.since * 1e6);
  const end = String(now * 1e6);
  const series = [...PENDING.series.values()];
  const spans = PENDING.spans.splice(0);
  PENDING.series.clear();
  PENDING.since = now;
  PENDING.lastFlush = now;
  const headers = collectorHeaders(env);
  const sends = [];
  if (series.length > 0) {
    const metrics = series.map((row) =>
      row.kind === "sum"
        ? {
            name: row.name,
            unit: "1",
            sum: {
              aggregationTemporality: 1,
              isMonotonic: true,
              dataPoints: [{ attributes: attributesOf(row.attributes), startTimeUnixNano: start, timeUnixNano: end, asInt: String(row.value) }],
            },
          }
        : {
            name: row.name,
            unit: "ms",
            histogram: {
              aggregationTemporality: 1,
              dataPoints: [
                {
                  attributes: attributesOf(row.attributes),
                  startTimeUnixNano: start,
                  timeUnixNano: end,
                  count: String(row.count),
                  sum: row.value,
                  min: row.min,
                  max: row.max,
                  bucketCounts: row.buckets.map(String),
                  explicitBounds: BOUNDS,
                },
              ],
            },
          },
    );
    sends.push(
      fetch(collector + "/v1/metrics", {
        method: "POST",
        headers,
        body: JSON.stringify({ resourceMetrics: [{ resource: resourceOf(env), scopeMetrics: [{ scope: { name: "stackra.gateway" }, metrics }] }] }),
      }),
    );
  }
  if (spans.length > 0)
    sends.push(
      fetch(collector + "/v1/traces", {
        method: "POST",
        headers,
        body: JSON.stringify({ resourceSpans: [{ resource: resourceOf(env), scopeSpans: [{ scope: { name: "stackra.gateway" }, spans }] }] }),
      }),
    );
  return Promise.allSettled(sends);
}

/** Records one answered request: its metrics, its span and its log line; sends when it is time. */
function observe(env, ctx, context, answer, startedMs) {
  const endedMs = Date.now();
  const duration = Math.max(0, endedMs - startedMs);
  const status = answer.status;
  const record = context.record;
  if (TELEMETRY.logs && (status >= 400 || Math.random() < TELEMETRY.logSampleRate))
    console.log(
      JSON.stringify({
        level: status >= 500 ? "error" : status >= 400 ? "warn" : "info",
        msg: "gateway.request",
        time: new Date(endedMs).toISOString(),
        requestId: context.requestId,
        traceId: context.traceId,
        spanId: context.spanId,
        method: context.method,
        route: record.route,
        service: record.service,
        endpoint: record.endpoint,
        status,
        durationMs: duration,
        code: record.code,
        reason: record.reason,
        actorKind: record.actorKind,
        degraded: record.degraded || undefined,
      }),
    );
  const collector = collectorOf(env);
  if (collector === undefined) return;
  const attributes = {
    service: record.service || "gateway",
    method: context.method,
    route: record.route,
    status: String(status),
    status_class: String(Math.floor(status / 100)) + "xx",
  };
  if (TELEMETRY.metrics) {
    seriesOf("sum", "stackra.gateway.requests", attributes).value += 1;
    const latency = seriesOf("histogram", "stackra.gateway.request.duration_ms", attributes);
    latency.value += duration;
    latency.count += 1;
    latency.min = Math.min(latency.min, duration);
    latency.max = Math.max(latency.max, duration);
    const bucket = BOUNDS.findIndex((bound) => duration <= bound);
    latency.buckets[bucket === -1 ? BOUNDS.length : bucket] += 1;
    if (status >= 500) seriesOf("sum", "stackra.gateway.errors", { ...attributes, code: record.code }).value += 1;
  }
  if (TELEMETRY.traces)
    PENDING.spans.push({
      traceId: context.traceId,
      spanId: context.spanId,
      ...(context.parentSpanId === undefined ? {} : { parentSpanId: context.parentSpanId }),
      name: context.method + " " + record.route,
      kind: 2,
      startTimeUnixNano: String(startedMs * 1e6),
      endTimeUnixNano: String(endedMs * 1e6),
      attributes: attributesOf({
        "http.request.method": context.method,
        "http.route": record.route,
        "http.response.status_code": status,
        "stackra.service": record.service,
        "stackra.endpoint": record.endpoint,
        "stackra.request_id": context.requestId,
        "error.type": record.code,
      }),
      status: { code: status >= 500 ? 2 : 1 },
    });
  const due =
    endedMs - PENDING.lastFlush >= FLUSH_MS || PENDING.series.size >= MAX_SERIES || PENDING.spans.length >= MAX_SPANS;
  if (!due) return;
  const sent = flush(env, collector);
  try {
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(sent);
  } catch {
    // a runtime without waitUntil: the sends still run, unawaited
  }
}

/** The answer to one request, recorded. */
async function handle(request, env, ctx) {
  const startedMs = Date.now();
  const url = new URL(request.url);
  const context = contextOf(request, env);
  let answer;
  try {
    answer = await route(request, env, url, context);
  } catch {
    context.record.reason = "gateway_failed";
    answer = refuse(context, 503, "upstream_unavailable", "unavailable", true);
  }
  answer = withCors(request, env, answer, context);
  try {
    observe(env, ctx, context, answer, startedMs);
  } catch {
    // recording never fails a request
  }
  return answer;
}

export default {
  /** One HTTP request to the API host. */
  async fetch(request, env, ctx) {
    return handle(request, env || {}, ctx);
  },
};
`;
