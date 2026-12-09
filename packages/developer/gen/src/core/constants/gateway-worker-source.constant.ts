/**
 * Stackra file contract:
 * Purpose: `GATEWAY_WORKER_SOURCE`, the code of a product's API gateway Worker (STA-3827), written by
 *          `emitGatewayWorker` below the route table and the error table it reads (`const TABLE = …`,
 *          `const PROBLEMS = …`). Modelled on the API gateway Encore runs
 *          for the Node target: one public host, every service behind it. Per request, in order:
 *          1. the request id (a well-formed inbound `x-request-id`, else a new `req_…`) and the W3C trace context (an
 *             inbound `traceparent` continued with a new span id for the gateway's hop, else a new trace);
 *          2. the gateway's own routes, GET or HEAD only: `/-/version` (its version id), `/healthz` and `/readyz` (each
 *             service's probe through its binding, 200 only when every one answers 2xx, else 503, with each service's
 *             status), and `/openapi.json` (an index of each service's document under its mount);
 *          3. the service whose mount is the longest prefix of the path (the Workers for Platforms bundle rule), the
 *             mount stripped; then its route by method and path, most specific first as the service's own table
 *             matches (a literal segment before `:param`, before a trailing `/*`). No route for the path is a 404
 *             `not_found`, a route for the path but not the method is a 405 `method_not_allowed` with `Allow`; an
 *             OPTIONS preflight passes to the service, whose CORS answers it;
 *          4. the call, through the service binding: the method, body and headers as sent (the caller's
 *             `Authorization`, cookies and `Stackra-On-Behalf-Of` untouched: the gateway never adds a credential), less
 *             every `x-stackra-gateway-*` and `x-stackra-internal-*` header a caller sent (only the gateway may set
 *             them), plus the request id, the trace context and `x-forwarded-host`, `-proto` and `-prefix`. A
 *             `Cloudflare-Workers-Version-Overrides` header is forwarded, so a deploy smoke reaches the service version
 *             under test; the service's answer, its `x-stackra-version` included, comes back as it is, with the request
 *             id added. A binding that throws is a 503 `upstream_unavailable`.
 *          Every error answer is RFC 9457 problem details (`application/problem+json`): the row of its code in
 *          `PROBLEMS` (written by `emitGatewayWorker` from `@stackra/errors`' one error table: `type`, `title`,
 *          `status`, `code`, `kind`, `category`, `retryable`) plus the request id as `correlationId`, with
 *          `Cache-Control: no-store`; every answer the gateway writes names its version in `x-stackra-version`.
 *          `not_found` is the kind's own row; `method_not_allowed` and `upstream_unavailable` are `TransportCode`s
 *          (kinds `validation` and `unavailable`), so no gateway code exists outside the table.
 * Boundary: plain JavaScript (an ES module with no import), so wrangler bundles it as it is and a test imports it
 *           directly; the error table arrives as the `PROBLEMS` constant above it, never written here. Holds no secret and reads only its bindings: one per service, and `CF_VERSION_METADATA`.
 * Runtime: worker
 * Governing contract: ADR 0542 (amendment of 2026-12-09); ADR 0140 (the error envelope); ADR 0232 (amendment of
 *                     2026-12-09: problem details from one table); STA-3827; STA-3622 (mounts).
 */

/** The gateway's code, after `const TABLE = { services: [...] };` and `const PROBLEMS = { <code>: { ... } };`. */
export const GATEWAY_WORKER_SOURCE = String.raw`
/** The header every Stackra Worker names its running version in, and the gateway's version route. */
const VERSION_HEADER = "x-stackra-version";
const VERSION_ROUTE = "/-/version";
/** How long one service probe may take before it counts as down. */
const PROBE_TIMEOUT_MS = 5000;
/** A request id the gateway keeps: short, URL-safe; anything else is replaced. */
const REQUEST_ID = /^[A-Za-z0-9._:-]{1,128}$/;
/** A W3C traceparent (version 00) with a trace id and parent id that are not all zeros. */
const TRACEPARENT = /^00-(?!0{32})([0-9a-f]{32})-(?!0{16})[0-9a-f]{16}-([0-9a-f]{2})$/;
/** Headers only the gateway may set: a caller's copies are dropped. */
const OWN_HEADER = /^x-stackra-(?:gateway|internal)-/;

/** Lower-case hex of n random bytes. */
function hex(n) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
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

/** The problem details of one gateway refusal: its code's row of the one error table, plus the request id. */
function refuse(context, code, extra) {
  const problem = { ...PROBLEMS[code], correlationId: context.requestId };
  const headers = ownHeaders(context, extra);
  headers.set("content-type", "application/problem+json");
  const body = context.method === "HEAD" ? null : JSON.stringify(problem);
  return new Response(body, { status: problem.status, headers });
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

/** The request id and trace context of one request. */
function contextOf(request, env) {
  const inboundId = request.headers.get("x-request-id");
  const requestId = inboundId !== null && REQUEST_ID.test(inboundId) ? inboundId : "req_" + hex(16);
  const inbound = TRACEPARENT.exec(request.headers.get("traceparent") || "");
  const traceId = inbound ? inbound[1] : hex(16);
  const flags = inbound ? inbound[2] : "01";
  return {
    method: request.method,
    requestId,
    traceparent: "00-" + traceId + "-" + hex(8) + "-" + flags,
    tracestate: inbound ? request.headers.get("tracestate") : null,
    version: versionOf(env),
  };
}

/** The call to service at path, with the caller's headers less the gateway's own, plus the gateway's. */
function forwarded(request, url, target, context) {
  const headers = new Headers();
  for (const [name, value] of request.headers) if (!OWN_HEADER.test(name)) headers.append(name, value);
  headers.set("x-request-id", context.requestId);
  headers.set("traceparent", context.traceparent);
  if (context.tracestate) headers.set("tracestate", context.tracestate);
  else headers.delete("tracestate");
  headers.set("x-forwarded-host", url.host);
  headers.set("x-forwarded-proto", url.protocol.replace(":", ""));
  headers.set("x-forwarded-prefix", target.mount === "/" ? "" : target.mount);
  const body = request.method === "GET" || request.method === "HEAD" ? null : request.body;
  return new Request("https://" + target.service.member + ".gateway.internal" + target.path + url.search, {
    method: request.method,
    headers,
    redirect: "manual",
    // The body passes on as the stream it arrived as. The fetch standard sends a stream only with duplex "half"
    // (Node and browsers refuse it without), so the gateway names it; workerd sends it either way.
    ...(body ? { body, duplex: "half" } : {}),
  });
}

/** The answer to one request. */
async function handle(request, env) {
  const url = new URL(request.url);
  const context = contextOf(request, env);
  const read = request.method === "GET" || request.method === "HEAD";
  if (read && url.pathname === VERSION_ROUTE) return json(context, 200, { version: context.version || null });
  if (read && url.pathname === "/healthz") return aggregate(env, context, "health");
  if (read && url.pathname === "/readyz") return aggregate(env, context, "ready");
  if (read && url.pathname === "/openapi.json") return openapiIndex(context);
  const mounted = servicesFor(url.pathname);
  const found =
    mounted === undefined
      ? undefined
      : request.method === "OPTIONS"
        ? preflight(mounted)
        : routeFor(mounted.services, request.method, mounted.path);
  if (found === undefined) return refuse(context, "not_found");
  if (found.allow !== undefined) return refuse(context, "method_not_allowed", { allow: found.allow.join(", ") });
  const binding = env[found.service.binding];
  if (binding === undefined || typeof binding.fetch !== "function") return refuse(context, "upstream_unavailable");
  let answer;
  try {
    answer = await binding.fetch(
      forwarded(request, url, { service: found.service, mount: mounted.mount, path: mounted.path }, context),
    );
  } catch {
    return refuse(context, "upstream_unavailable");
  }
  const headers = new Headers(answer.headers);
  headers.set("x-request-id", context.requestId);
  return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers });
}

/** An OPTIONS preflight on a path any route of the mount knows goes to that route's service. */
function preflight(mounted) {
  const segments = mounted.path.split("/").filter((part) => part !== "");
  for (const service of mounted.services)
    for (const route of service.compiled)
      if (matches(route.pattern, segments)) return { service, route };
  return undefined;
}

export default {
  /** One HTTP request to the API host. */
  async fetch(request, env) {
    return handle(request, env);
  },
};
`;
