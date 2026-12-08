/**
 * Stackra file contract:
 * Purpose: `AppServicesModelProvidersDriver`, the `app_services` `ModelProviders` driver: it lists one
 *          `ModelProviderDriver`, provider key `app_services`, whose models answer through the hosting platform's
 *          app-services AI route, so an app hosted on a platform (a member app on Workers for Platforms) calls models
 *          with no key and no vendor SDK of its own. A route row names it as `{ provider: "app_services", model:
 *          "fast" }`: the model id is the platform's tier (`fast`, `smart`), and the platform picks the model for it
 *          (the platform's current Claude models, for example), meters the call and holds the key.
 * Boundary: plain `fetch` only (through `appServicesModel`), so it runs on workerd. Every setting is config
 *           (`AiConfig`); code names no host. The route row's region is not sent: the platform serves the call from
 *           its own region, so a data class that must stay in one region is not routed to this provider by its own
 *           route rows. The Bedrock and Anthropic drivers stay the ai service's (ADR 0156); this one is for apps
 *           that a platform hosts. The constructor takes class tokens only (ADR 0294 rule 17), so gen can wire it.
 * Runtime: isomorphic
 * Governing contract: ADR 0156 (decision 2: provider drivers); ADR 0294 (decisions 4 and 16, rule 17); ADR 0266
 *                     (config picks the driver); ADR 0542 (the Workers target); STA-3635 (P5, S13: app-services
 *                     drivers selected by config, so app code has no keys).
 */
import { Driver } from "@stackra/container";

import type { AiConfig } from "#config/ai.config";
import { appServicesModel } from "#core/functions/app-services-model.function";
import { ModelProviders } from "#core/ports/model-providers.port";
import type { ModelProviderDriver } from "#core/types/model-provider-driver.type";

/**
 * Lists the platform's app-services provider.
 *
 * @example
 * // runway config of a member app hosted on the platform: config.ai: { appServicesUrl: "https://apps.example.com" }
 * // a route row { provider: "app_services", model: "fast" } of the member's route table
 * const model = resolveModel(routeModel(request, table), providers.drivers());
 */
export class AppServicesModelProvidersDriver extends Driver(ModelProviders) {
  /** The one provider this driver lists. */
  private readonly provider: ModelProviderDriver;

  /**
   * @param config - the AI configuration: the platform's base address and the wait for an answer to start.
   */
  constructor(config: AiConfig) {
    super();
    this.provider = {
      provider: "app_services",
      model: (model) => appServicesModel(config, model),
    };
  }

  /** The `app_services` provider driver. */
  drivers(): readonly ModelProviderDriver[] {
    return [this.provider];
  }
}
