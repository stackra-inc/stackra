/**
 * Stackra file contract:
 * Purpose: `emitGatewayWorker(plan)`, a product's API gateway Worker (STA-3827): one plain JavaScript module at
 *          `GATEWAY_FILES.entry` whose route table (`const TABLE`) is `plan` (each routed service's member, mount,
 *          binding, probes and HTTP routes from its Workers facts) and whose code is `GATEWAY_WORKER_SOURCE`. The
 *          table is what makes the gateway answer an unknown path with 404 and a wrong method with 405 before any
 *          service is called, as Encore's gateway does for the Node target. A service under a mount also gets its own
 *          probes as GET routes (`/billing/healthz`, `/billing/readyz`), which a deploy smokes through the gateway.
 * Boundary: pure. The table is checked here, so a broken plan never ships: a member, mount, binding or route that
 *           cannot be written into the module, or two services on one mount that claim the same method and path (the
 *           gateway could not tell them apart), throws a `TypeError` naming it. The module reads only its bindings, so
 *           it holds no environment's names: Runway renders those into the deploy config.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import { ErrorKind, problemOf, TransportCode } from "@stackra/errors";

import { GATEWAY_FILES } from "#core/constants/gateway-files.constant";
import { GATEWAY_WORKER_SOURCE } from "#core/constants/gateway-worker-source.constant";
import type { GatewayWorkerPlan } from "#core/types/gateway-worker-plan.type";
import type { GeneratedFile } from "#core/types/generated-file.type";

/** The comment above the gateway's error table. */
const PROBLEMS_COMMENT =
  "/** The gateway's refusal codes as problem details, from @stackra/errors' one error table (ADR 0232). */";

/** A mount: `/`, or path segments with no trailing slash (the bundle mode rule). */
const MOUNT = /^\/(?:[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)?$/;

/** A route path as a service's table holds it. */
const PATH = /^\/[A-Za-z0-9/_.:*~-]*$/;

/** A wrangler binding name. */
const BINDING = /^[A-Z][A-Z0-9_]*$/;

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
      })),
    },
    null,
    2,
  );
  // The gateway's codes as rows of the one error table (`@stackra/errors`), so the Worker, which imports nothing,
  // answers the same problem details as every other transport (ADR 0232 amendment of 2026-12-09).
  const problems = JSON.stringify(
    Object.fromEntries(
      [
        problemOf({ kind: ErrorKind.NotFound }),
        problemOf(TransportCode.MethodNotAllowed),
        problemOf(TransportCode.UpstreamUnavailable),
      ].map((problem) => [problem.code, problem]),
    ),
    null,
    2,
  );
  const header = [
    "// @generated by stackra gen: the product's API gateway Worker (STA-3827). Do not edit; `stackra runway deploy`",
    "// writes it again before each gateway upload. One public host; every service behind it through a service binding.",
    "",
    "/** The routed services: member, mount, binding, probes and HTTP routes (from each service's Workers facts). */",
  ].join("\n");
  return {
    path: GATEWAY_FILES.entry,
    content: `${header}\nconst TABLE = ${table};\n${PROBLEMS_COMMENT}\nconst PROBLEMS = ${problems};\n${GATEWAY_WORKER_SOURCE}`,
  };
}
