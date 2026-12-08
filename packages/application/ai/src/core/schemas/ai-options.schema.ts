/**
 * Stackra file contract:
 * Purpose: `AiOptions`, the shape of `AiConfig`: where the `app_services` `ModelProviders` driver reaches the hosting
 *          platform's AI route (`appServicesUrl`) and how long it waits for the answer to start (`appServicesTimeoutMs`).
 * Boundary: a shape class; the time limit carries `@Int` with the shipped schema's range, because gen refuses a
 *           number field with no `@Int` or `@Num`. It registers this package's own schema (`AI_CONFIG_SCHEMA`) for
 *           itself when the module loads, so `buildConfig(AiConfig)` validates with no generated file. Runway sets the
 *           values per environment (`config.ai`); code names no host.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4, 19 and 26); ADR 0266 (config picks the driver); ADR 0156 (decision 2:
 *                     provider drivers); STA-3635 (P5, S13: the app-services model driver).
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";

import { AI_CONFIG_SCHEMA } from "#core/constants/ai-config-schema.constant";

/**
 * The AI settings of a member.
 *
 * @example
 * export class AiConfig extends BaseAiConfig {
 *   override appServicesUrl = "https://apps.example.com";
 * }
 */
export class AiOptions extends Schema {
  /**
   * How long the `app_services` model driver waits for the platform to start answering, in ms (1 second to 5
   * minutes). Only the wait for the answer's headers is bounded: a streamed answer may take longer.
   */
  @Int({
    min: 1000,
    max: 300_000,
  })
  appServicesTimeoutMs = 60_000;

  /**
   * The hosting platform's base address the `app_services` model driver calls (the route is
   * `/api/app-services/ai/generate` under it): an `https://` URL, or `http://` for a local preview. Not a secret: the
   * platform adds the app's identity outside the app and holds the model keys. Empty until runway sets it
   * (`config.ai`), and the driver refuses to call while it is empty.
   */
  appServicesUrl = "";
}

registerSchemas([[AiOptions, AI_CONFIG_SCHEMA]]);
