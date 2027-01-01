/**
 * Stackra file contract:
 * Purpose: `gatewayPlanOf(settings, factsOf)`, the plan the product's API gateway is written from (STA-3827): each
 *          route of `gatewayRoutesOf` with its binding (`gatewayBindingOf`), the probes and HTTP routes of the
 *          member's Workers facts and the request limits of its `gateway.routes` entry; and the gateway's policy from
 *          the block: `auth` (the verifier defaults to the first routed service), `telemetry`, `cors` and
 *          `requestLimits` (the plan's `limits`).
 * Boundary: pure. A routed member with no facts is refused with a `RunwayUnresolvedError` naming the export that
 *           writes them, since a gateway without a service's routes would answer every call to it with 404. No
 *           environment's value is read: the origins and the collector are the deploy config's
 *           (`renderGatewayConfig`).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); ADR 0209 (amendment of 2026-12-09); STA-3827.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { gatewayBindingOf } from "#core/functions/gateway-binding-of.function";
import { gatewayRoutesOf } from "#core/functions/gateway-routes-of.function";
import type { CloudflareWorkersSettings } from "#core/types/cloudflare-workers-settings.type";
import type { GatewayPlan } from "#core/types/gateway-plan.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/**
 * The gateway plan of `settings`.
 *
 * @param factsOf - the Workers facts of a member key, or `undefined` when none were exported.
 * @throws RunwayUnresolvedError when a routed member has no facts.
 * @example
 * gatewayPlanOf(settings, (key) => facts.get(key)).services[0]?.binding; // "SVC_BILLING"
 */
export function gatewayPlanOf(
  settings: Pick<CloudflareWorkersSettings, "gateway" | "members">,
  factsOf: (member: string) => WorkerBuildFacts | undefined,
): GatewayPlan {
  const routes = gatewayRoutesOf(settings);
  const { auth, telemetry, cors, requestLimits } = settings.gateway;
  return {
    services: routes.map(({ member, mount }) => {
      const facts = factsOf(member);
      if (facts === undefined)
        throw new RunwayUnresolvedError(
          `the API gateway routes ${member}, which has no Workers facts: run stackra runway workers:export --member ${member} first`,
        );
      const entry = settings.gateway.routes[member];
      return {
        member,
        mount,
        binding: gatewayBindingOf(member),
        probes: facts.probes,
        // Facts written before routes were part of them carry none: re-export the service to route it.
        routes: facts.routes ?? [],
        ...(entry === false || entry?.requestLimits === undefined
          ? {}
          : { limits: entry.requestLimits }),
        ...(entry === false || entry?.endpoints === undefined
          ? {}
          : { endpoints: entry.endpoints }),
      };
    }),
    // checkWorkersGateway refuses a verifier that is not routed; with none named, the first routed service verifies.
    auth: { mode: auth.mode, verifier: auth.verifier ?? routes[0]?.member ?? "" },
    telemetry: {
      metrics: telemetry.metrics,
      traces: telemetry.traces,
      logs: telemetry.logs,
      logSampleRate: telemetry.logSampleRate,
    },
    cors: {
      methods: cors.methods,
      headers: cors.headers,
      exposeHeaders: cors.exposeHeaders,
      credentials: cors.credentials,
      maxAgeSeconds: cors.maxAgeSeconds,
    },
    limits: requestLimits,
  };
}
