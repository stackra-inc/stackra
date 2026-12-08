/**
 * Stackra file contract:
 * Purpose: `renderGatewayConfig(settings, environment, operational, main)`, the whole wrangler config the product's API
 *          gateway deploys with in one environment (STA-3827): its name (`gatewayWorkerNameOf`), gen's module as `main`,
 *          one service binding per routed member (`gatewayBindingOf`, to the member's Worker of this environment,
 *          `workerNameOf` over its `service.name`), its version metadata binding, and its operational settings from
 *          runway.yaml (`renderWranglerConfig`: the API host as a Custom Domain, observability, placement...).
 * Boundary: pure; `operational` is the gateway's merged settings for the environment. The gateway holds no secret, no
 *           var and no other binding: it reaches nothing but the services it routes.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); ADR 0519 (operational settings); STA-3827.
 */
import { WORKER_GATEWAY } from "#core/constants/worker-gateway.constant";
import { gatewayBindingOf } from "#core/functions/gateway-binding-of.function";
import { gatewayRoutesOf } from "#core/functions/gateway-routes-of.function";
import { gatewayWorkerNameOf } from "#core/functions/gateway-worker-name-of.function";
import { renderWranglerConfig } from "#core/functions/render-wrangler-config.function";
import { workerNameOf } from "#core/functions/worker-name-of.function";
import type { CloudflareWorkersSettings } from "#core/types/cloudflare-workers-settings.type";
import type { WorkerSettings } from "#core/types/worker-settings.type";

/**
 * The gateway's deploy config.
 *
 * @param main - gen's module, relative to the folder the config is written in (wrangler resolves it from there).
 * @example
 * renderGatewayConfig(settings, "staging", workerSettings, "worker.js").services;
 * // [{ binding: "SVC_BILLING", service: "billing-billing-staging" }]
 */
export function renderGatewayConfig(
  settings: Pick<CloudflareWorkersSettings, "gateway" | "members">,
  environment: string,
  operational: WorkerSettings,
  main: string,
): Record<string, unknown> {
  const services = gatewayRoutesOf(settings).map(({ member }) => {
    const service = settings.members[member]?.service;
    return {
      binding: gatewayBindingOf(member),
      // gatewayRoutesOf routes generated services only, so the service block is there.
      service: workerNameOf(service?.name ?? "{member}-{environment}", member, environment),
    };
  });
  return renderWranglerConfig(
    {
      name: gatewayWorkerNameOf(settings, environment),
      main,
      services,
      version_metadata: { binding: WORKER_GATEWAY.versionBinding },
    },
    operational,
  );
}
