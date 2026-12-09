/**
 * Stackra file contract:
 * Purpose: `emitGatewayWorker(plan)`, a product's API gateway Worker (STA-3827): one plain JavaScript module at
 *          `GATEWAY_FILES.entry` whose route table (`const TABLE`) is `plan` (each routed service's member, mount,
 *          binding, probes and HTTP routes from its Workers facts) and whose code is `GATEWAY_WORKER_SOURCE`. The
 *          table is what makes the gateway answer an unknown path with 404 and a wrong method with 405 before any
 *          service is called, as Encore's gateway does for the Node target. A service under a mount also gets its own
 *          probes as GET routes (`/billing/healthz`, `/billing/readyz`), which a deploy smokes through the gateway.
 *          The plan's policy goes into the table too (`auth`, `telemetry`, `cors`, `limits`, and each service's
 *          `limits` and `endpoints`), so the gateway authenticates, records, answers browsers and limits as runway.yaml
 *          says; a plan without them writes the first phase's gateway.
 * Boundary: pure. The table is checked here, so a broken plan never ships: a member, mount, binding or route that
 *           cannot be written into the module, two services on one mount that claim the same method and path (the
 *           gateway could not tell them apart), a verifier that is not a routed service, an endpoint limit naming no
 *           route of its service, a limit or CORS value out of range, throws a `TypeError` naming it. The module reads
 *           only its bindings, vars and secrets, so it holds no environment's names: Runway renders those into the
 *           deploy config.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); ADR 0209 (amendment of 2026-12-09); STA-3827.
 */
import { GATEWAY_FILES } from "#core/constants/gateway-files.constant";
import { GATEWAY_WORKER_SOURCE } from "#core/constants/gateway-worker-source.constant";
import type { GatewayWorkerLimits } from "#core/types/gateway-worker-limits.type";
import type { GatewayWorkerPlan } from "#core/types/gateway-worker-plan.type";
import type { GeneratedFile } from "#core/types/generated-file.type";

/** A mount: `/`, or path segments with no trailing slash (the bundle mode rule). */
const MOUNT = /^\/(?:[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)?$/;

/** A route path as a service's table holds it. */
const PATH = /^\/[A-Za-z0-9/_.:*~-]*$/;

/** A wrangler binding name. */
const BINDING = /^[A-Z][A-Z0-9_]*$/;

/** An HTTP method as a route table or a CORS answer names it, `*` for any. */
const METHOD = /^(?:[A-Z]+|\*)$/;

/** A header name (RFC 9110 token), as a CORS answer lists it. */
const HEADER = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Whether `value` is a whole number of at least `min`. */
const isCount = (value: unknown, min: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min;

/**
 * `limits` checked and copied with only the keys the gateway reads.
 *
 * @throws TypeError naming `at` when a value is out of range.
 */
function limitsOf(
  limits: GatewayWorkerLimits | undefined,
  at: string,
): GatewayWorkerLimits | undefined {
  if (limits === undefined) return undefined;
  const { bodyBytes, rateLimit } = limits;
  if (bodyBytes !== undefined && !isCount(bodyBytes, 1))
    throw new TypeError(`${at}: bodyBytes must be a whole number of bytes, at least 1`);
  if (rateLimit !== undefined) {
    if (!isCount(rateLimit.requests, 1) || !isCount(rateLimit.windowSeconds, 1))
      throw new TypeError(
        `${at}: a rate limit needs at least 1 request per window of at least 1 second`,
      );
    if (rateLimit.per !== "caller" && rateLimit.per !== "client")
      throw new TypeError(`${at}: a rate limit counts per "caller" or per "client"`);
  }
  return {
    ...(bodyBytes === undefined ? {} : { bodyBytes }),
    ...(rateLimit === undefined
      ? {}
      : {
          rateLimit: {
            requests: rateLimit.requests,
            windowSeconds: rateLimit.windowSeconds,
            per: rateLimit.per,
          },
        }),
  };
}

/**
 * The policy of `plan` checked and copied with only the keys the gateway reads.
 *
 * @throws TypeError when the verifier is not routed, or a CORS or telemetry value is out of range.
 */
function policyOf(plan: GatewayWorkerPlan): Record<string, unknown> {
  const policy: Record<string, unknown> = {};
  if (plan.auth !== undefined) {
    if (plan.auth.mode !== "passthrough" && plan.auth.mode !== "verify")
      throw new TypeError(
        `the gateway's auth mode is "passthrough" or "verify", not "${plan.auth.mode}"`,
      );
    if (plan.auth.mode === "verify" && !plan.services.some((s) => s.member === plan.auth?.verifier))
      throw new TypeError(
        `the gateway's verifier "${plan.auth.verifier}" is not a routed service: name one of ${plan.services.map((s) => s.member).join(", ")}`,
      );
    policy["auth"] = { mode: plan.auth.mode, verifier: plan.auth.verifier };
  }
  if (plan.telemetry !== undefined) {
    const { metrics, traces, logs, logSampleRate } = plan.telemetry;
    if (!(logSampleRate >= 0 && logSampleRate <= 1))
      throw new TypeError(
        `the gateway's logSampleRate must be between 0 and 1, not ${logSampleRate}`,
      );
    policy["telemetry"] = { metrics, traces, logs, logSampleRate };
  }
  if (plan.cors !== undefined) {
    const { methods, headers, exposeHeaders, credentials, maxAgeSeconds } = plan.cors;
    for (const method of methods)
      if (!METHOD.test(method))
        throw new TypeError(`the gateway's CORS lists the method "${method}"`);
    for (const header of [...headers, ...exposeHeaders])
      if (!HEADER.test(header))
        throw new TypeError(`the gateway's CORS lists the header "${header}"`);
    if (!isCount(maxAgeSeconds, 0))
      throw new TypeError(
        `the gateway's CORS maxAgeSeconds must be a whole number, not ${maxAgeSeconds}`,
      );
    policy["cors"] = { methods, headers, exposeHeaders, credentials, maxAgeSeconds };
  }
  const limits = limitsOf(plan.limits, "the gateway's limits");
  if (limits !== undefined) policy["limits"] = limits;
  return policy;
}

/** The route `method path` with every `:param` name made one, so two spellings of one route compare equal. */
const shapeOf = (method: string, path: string): string =>
  `${method} ${path.replaceAll(/:[^/]+/g, ":")}`;

/**
 * The gateway module of `plan`.
 *
 * @throws TypeError when a service or route cannot be written, or two services on one mount claim one route.
 * @example
 * emitGatewayWorker({ services: [{ member: "billing", mount: "/billing", binding: "SVC_BILLING",
 *   probes: { health: "/healthz", ready: "/readyz" }, routes: [] }] }).path; // ".stackra/gateway/worker.js"
 */
export function emitGatewayWorker(plan: GatewayWorkerPlan): GeneratedFile {
  const claimed = new Map<string, string>();
  for (const service of plan.services) {
    if (!/^[a-z][a-z0-9_-]*$/.test(service.member))
      throw new TypeError(`gateway service "${service.member}" is not a member key`);
    if (!MOUNT.test(service.mount))
      throw new TypeError(`gateway service ${service.member} has the mount "${service.mount}"`);
    if (!BINDING.test(service.binding))
      throw new TypeError(`gateway service ${service.member} has the binding "${service.binding}"`);
    for (const path of [
      service.probes.health,
      service.probes.ready,
      ...service.routes.map((r) => r.path),
    ])
      if (!PATH.test(path))
        throw new TypeError(`gateway service ${service.member} has the route path "${path}"`);
    for (const route of service.routes) {
      const key = `${service.mount} ${shapeOf(route.method, route.path)}`;
      const other = claimed.get(key);
      if (other !== undefined && other !== service.member)
        throw new TypeError(
          `${service.member} and ${other} both serve ${route.method} ${route.path} under ${service.mount}: give one another mount`,
        );
      claimed.set(key, service.member);
    }
    for (const endpoint of Object.keys(service.endpoints ?? {}))
      if (!service.routes.some((route) => `${route.method} ${route.path}` === endpoint))
        throw new TypeError(
          `gateway service ${service.member} limits "${endpoint}", which is none of its routes: write it as "<METHOD> <path>" from its route table`,
        );
  }
  const table = JSON.stringify(
    {
      services: plan.services.map((service) => ({
        member: service.member,
        mount: service.mount,
        binding: service.binding,
        probes: { health: service.probes.health, ready: service.probes.ready },
        routes: [
          ...service.routes.map((route) => ({
            method: route.method,
            path: route.path,
            endpoint: route.endpoint,
            anonymous: route.anonymous,
          })),
          // A mounted service's own probes are reachable under its mount (`/billing/healthz`), so a deploy smokes each
          // service through the gateway; at the root, `/healthz` is the gateway's aggregate.
          ...(service.mount === "/"
            ? []
            : [service.probes.health, service.probes.ready].map((path) => ({
                method: "GET",
                path,
                endpoint: "probe",
                anonymous: true,
              }))),
        ],
        ...(service.limits === undefined
          ? {}
          : { limits: limitsOf(service.limits, `gateway service ${service.member}'s limits`) }),
        ...(service.endpoints === undefined
          ? {}
          : {
              endpoints: Object.fromEntries(
                Object.entries(service.endpoints).map(([endpoint, limits]) => [
                  endpoint,
                  limitsOf(limits, `gateway service ${service.member}'s "${endpoint}" limits`),
                ]),
              ),
            }),
      })),
      ...policyOf(plan),
    },
    null,
    2,
  );
  const header = [
    "// @generated by stackra gen: the product's API gateway Worker (STA-3827). Do not edit; `stackra runway deploy`",
    "// writes it again before each gateway upload. One public host; every service behind it through a service binding.",
    "",
    "/** The routed services (member, mount, binding, probes, HTTP routes, limits) and the gateway's policy. */",
  ].join("\n");
  return {
    path: GATEWAY_FILES.entry,
    content: `${header}\nconst TABLE = ${table};\n${GATEWAY_WORKER_SOURCE}`,
  };
}
