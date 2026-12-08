/**
 * Stackra file contract:
 * Purpose: `gatewayWorkerNameOf(settings, environment)`, the name of the product's API gateway Worker in one
 *          environment (STA-3827): `gateway.name` with `{environment}` (and `{member}`, `gateway`) filled in.
 * Boundary: pure. A name Cloudflare would refuse throws a `RunwayInvalidError` at `gateway.name`.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import { WORKER_GATEWAY } from "#core/constants/worker-gateway.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { workerNameOf } from "#core/functions/worker-name-of.function";
import type { CloudflareWorkersSettings } from "#core/types/cloudflare-workers-settings.type";

/**
 * The gateway's Worker name.
 *
 * @throws RunwayInvalidError when the rendered name is not a Worker name.
 * @example
 * gatewayWorkerNameOf({ gateway: { name: "billing-gateway-{environment}" } }, "staging"); // "billing-gateway-staging"
 */
export function gatewayWorkerNameOf(
  settings: { readonly gateway: Pick<CloudflareWorkersSettings["gateway"], "name"> },
  environment: string,
): string {
  try {
    return workerNameOf(settings.gateway.name, WORKER_GATEWAY.key, environment);
  } catch (error) {
    if (!(error instanceof RunwayInvalidError)) throw error;
    throw new RunwayInvalidError(
      "runway.yaml",
      error.issues.map((issue) => ({ ...issue, path: "targets.cloudflare-workers.gateway.name" })),
    );
  }
}
