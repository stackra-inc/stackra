/**
 * Stackra file contract:
 * Purpose: `renderGatewayConfig(settings, environment, operational, main)`, the whole wrangler config the product's API
 *          gateway deploys with in one environment (STA-3827): its name (`gatewayWorkerNameOf`), gen's module as `main`,
 *          one service binding per routed member (`gatewayBindingOf`, to the member's Worker of this environment,
 *          `workerNameOf` over its `service.name`), its version metadata binding, its operational settings from
 *          runway.yaml (`renderWranglerConfig`: the API host as a Custom Domain, observability, placement...), and the
 *          vars the gateway reads in this environment: `STACKRA_ENVIRONMENT`, `OTEL_SERVICE_NAME` (its Worker name),
 *          `STACKRA_GATEWAY_CORS_ORIGINS` (the environment's `cors.origins`, else the block's, comma-separated; left
 *          out when none) and `OTEL_EXPORTER_OTLP_ENDPOINT` (the environment's `telemetry.endpoint`, else the block's;
 *          left out when none, so nothing is sent).
 * Boundary: pure; `operational` is the gateway's merged settings for the environment. Its vars are names, origins and a
 *           URL, never a secret: the signing key and the collector's headers ride the upload as secrets
 *           (`gatewaySecretsOf`). It holds no other binding: it reaches nothing but the services it routes.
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
  const name = gatewayWorkerNameOf(settings, environment);
  const own = settings.gateway.environments?.[environment];
  const origins = own?.cors?.origins ?? settings.gateway.cors.origins;
  const collector = own?.telemetry?.endpoint ?? settings.gateway.telemetry.endpoint;
  return renderWranglerConfig(
    {
      name,
      main,
      services,
      version_metadata: { binding: WORKER_GATEWAY.versionBinding },
      vars: {
        STACKRA_ENVIRONMENT: environment,
        OTEL_SERVICE_NAME: name,
        ...(origins.length === 0 ? {} : { STACKRA_GATEWAY_CORS_ORIGINS: origins.join(",") }),
        ...(collector === undefined ? {} : { OTEL_EXPORTER_OTLP_ENDPOINT: collector }),
      },
    },
    operational,
  );
}
