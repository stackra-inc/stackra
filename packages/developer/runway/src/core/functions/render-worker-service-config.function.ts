/**
 * Stackra file contract:
 * Purpose: `renderWorkerServiceConfig(facts, service, settings, env, options)`, the whole wrangler config a generated
 *          Workers service deploys with in one environment: its name, the binding blocks of `renderWorkerBindings`
 *          (from gen's facts and the member's `service` block, ids from the job environment) and the operational
 *          settings of `renderWranglerConfig` (from runway.yaml's layers). The compatibility flags are the union of
 *          what the bundle needs (the facts) and what runway.yaml adds, so neither home can drop the other's. `main` is
 *          rewritten relative to the folder the config is written in, as wrangler resolves it.
 * Boundary: pure. Refuses, with a `RunwayInvalidError`, a placement set in both the `service` block and the operational
 *           settings (one home per key); every other problem comes from the two renderers.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2); ADR 0519 (decisions 1 and 3, amended by 0542).
 */
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { renderWorkerBindings } from "#core/functions/render-worker-bindings.function";
import { renderWranglerConfig } from "#core/functions/render-wrangler-config.function";
import type { RenderWorkerServiceConfigOptions } from "#core/types/render-worker-service-config-options.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerServiceSettings } from "#core/types/worker-service-settings.type";
import type { WorkerSettings } from "#core/types/worker-settings.type";

/**
 * The deploy config of a generated Workers service.
 *
 * @throws RunwayInvalidError from either renderer, or when `placement` is set in both homes.
 * @example
 * renderWorkerServiceConfig(facts, service, workerSettingsOf(target, "example", "staging"), process.env, {
 *   name: "example-staging",
 *   member: "example",
 *   environment: "staging",
 *   main: "../entry/worker.ts",
 * });
 */
export function renderWorkerServiceConfig(
  facts: WorkerBuildFacts,
  service: WorkerServiceSettings,
  settings: WorkerSettings,
  env: Readonly<Record<string, string | undefined>>,
  options: RenderWorkerServiceConfigOptions,
): Record<string, unknown> {
  if (service.placement !== undefined && settings.placement !== undefined)
    throw new RunwayInvalidError("runway.yaml", [
      {
        path: `targets.cloudflare-workers.members.${options.member}.placement`,
        message: "placement is set in both the member and its service block: keep one",
      },
    ]);
  const bindings = renderWorkerBindings(facts, service, env, {
    live: options.live,
    member: options.member,
    environment: options.environment,
  });
  const { compatibilityFlags, ...operational } = settings;
  // The bundle's flags (nodejs_compat) and runway.yaml's together, each once, in that order.
  const flags = [...new Set([...bindings.compatibility_flags, ...(compatibilityFlags ?? [])])];
  return {
    ...renderWranglerConfig(
      {
        name: options.name,
        ...bindings,
        main: options.main ?? bindings.main,
        compatibility_flags: flags,
      },
      operational,
    ),
    // See the build config: entity class names must survive minify, or compiledFunctions lookups miss.
    keep_names: true,
  };
}
