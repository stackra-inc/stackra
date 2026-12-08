/**
 * Stackra file contract:
 * Purpose: `gatewayPlanOf(settings, factsOf)`, the plan the product's API gateway is written from (STA-3827): each
 *          route of `gatewayRoutesOf` with its binding (`gatewayBindingOf`) and the probes and HTTP routes of the
 *          member's Workers facts.
 * Boundary: pure. A routed member with no facts is refused with a `RunwayUnresolvedError` naming the export that
 *           writes them, since a gateway without a service's routes would answer every call to it with 404.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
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
  return {
    services: gatewayRoutesOf(settings).map(({ member, mount }) => {
      const facts = factsOf(member);
      if (facts === undefined)
        throw new RunwayUnresolvedError(
          `the API gateway routes ${member}, which has no Workers facts: run stackra runway workers:export --member ${member} first`,
        );
      return {
        member,
        mount,
        binding: gatewayBindingOf(member),
        probes: facts.probes,
        // Facts written before routes were part of them carry none: re-export the service to route it.
        routes: facts.routes ?? [],
      };
    }),
  };
}
