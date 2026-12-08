/**
 * Stackra file contract:
 * Purpose: `CodeSendLimitsConfig`, the configuration of the emailed sign-in code send limits (key
 *          `identity.code_send_limits`): per address over ten minutes and over a day, per network address over ten
 *          minutes for each client tier, the global per-minute brake and the one `Retry-After` every refusal gives.
 * Boundary: a configuration class over `CodeSendLimitsOptions` with no env map and no secret. Every value is a
 *           setting with the shipped default (STA-3683), so an operator changes a number in the dashboard's config
 *           layer (runway's `config.identity.code_send_limits`) and no app code changes. Read by
 *           `CodeSendLimitsService` only; server only.
 * Runtime: isomorphic
 * Governing contract: STA-3683; ADR 0294 (decisions 19 and 20); ADR 0217 (decision 2: token buckets).
 */
import { Config } from "@stackra/config";

import { CodeSendLimitsOptions } from "#core/schemas/code-send-limits-options.schema";

/**
 * The emailed sign-in code send limits.
 *
 * @example
 * import { CodeSendLimitsConfig as BaseCodeSendLimitsConfig } from "@stackra/identity";
 *
 * export class CodeSendLimitsConfig extends BaseCodeSendLimitsConfig {
 *   override globalPerMinute = 300; // a launch week with a large mailing
 * }
 */
export class CodeSendLimitsConfig extends Config({ schema: CodeSendLimitsOptions }) {}
