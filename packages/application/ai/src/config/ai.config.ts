/**
 * Stackra file contract:
 * Purpose: `AiConfig`, the configuration of @stackra/ai (key `ai`): where the `app_services` `ModelProviders` driver
 *          reaches the hosting platform's AI route, and how long it waits for the answer to start.
 * Boundary: a configuration class over `AiOptions` with no env map; runway's `config.ai` layer sets it per
 *           environment. A host overrides it as `class AiConfig extends BaseAiConfig` with `override` members only.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR 0266; STA-3635.
 */
import { Config } from "@stackra/config";

import { AiOptions } from "#core/schemas/ai-options.schema";

/**
 * The AI configuration.
 *
 * @example
 * import { AiConfig as BaseAiConfig } from "@stackra/ai";
 *
 * export class AiConfig extends BaseAiConfig {
 *   override appServicesUrl = "https://apps.example.com";
 * }
 */
export class AiConfig extends Config({ schema: AiOptions }) {}
