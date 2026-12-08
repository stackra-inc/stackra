/**
 * Stackra file contract:
 * Purpose: `CodeSendLimitsOptions`, the shape of `CodeSendLimitsConfig`: how many emailed sign-in codes one address,
 *          one network address and the whole deployment may be sent, per client tier, and the one `Retry-After` every
 *          refusal gives (STA-3683, the numbers Tanel runs in production, tanel-hq/agentic #168).
 * Boundary: a shape class; it registers this package's own schema (`CODE_SEND_LIMITS_CONFIG_SCHEMA`) when the module
 *           loads. Each limit is a token bucket in the `RateLimitStore` that holds the limit and refills it over its
 *           window (the window form of STA-3604's `rateLimit`), so a burst of the limit passes and the next send waits
 *           for a refill. No secret.
 * Runtime: isomorphic
 * Governing contract: STA-3683; ADR 0294 (decisions 19 and 26); ADR 0217 (decision 2).
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";

import { CODE_SEND_LIMITS_CONFIG_SCHEMA } from "#core/constants/code-send-limits-config-schema.constant";

/**
 * The emailed sign-in code send limits.
 *
 * @example
 * export class CodeSendLimitsConfig extends BaseCodeSendLimitsConfig {
 *   override webPerAddress = 5;
 * }
 */
export class CodeSendLimitsOptions extends Schema {
  /** Seconds of the short window the per-address and per-network limits refill over (ten minutes). */
  @Int({
    min: 1,
    max: 86_400,
  })
  windowSeconds = 600;

  /** Seconds of the daily window `perAddressPerDay` refills over. */
  @Int({
    min: 1,
    max: 604_800,
  })
  dayWindowSeconds = 86_400;

  /** Codes one email address may be sent per day, whatever the client. */
  @Int({
    min: 1,
    max: 1000,
  })
  perAddressPerDay = 10;

  /** Codes one email address may be sent per short window from a browser whose bot check passed. */
  @Int({
    min: 1,
    max: 1000,
  })
  webPerAddress = 3;

  /** Code sends one network address (IP) may ask for per short window from a browser. */
  @Int({
    min: 1,
    max: 100_000,
  })
  webPerNetwork = 20;

  /**
   * Codes one email address may be sent per short window from a native app (attested, or unattested while device
   * attestation runs monitor-only): tighter than the web, because any client can claim to be the app.
   */
  @Int({
    min: 1,
    max: 1000,
  })
  nativePerAddress = 2;

  /** Code sends one network address may ask for per short window from a native app. */
  @Int({
    min: 1,
    max: 100_000,
  })
  nativePerNetwork = 10;

  /** Codes one email address may be sent per short window from a native app with no verified device proof, while
   *  device attestation is enforced: the strict tier. */
  @Int({
    min: 1,
    max: 1000,
  })
  nativeUnattestedPerAddress = 1;

  /** Code sends one network address may ask for per short window from an unattested native app (enforced). */
  @Int({
    min: 1,
    max: 100_000,
  })
  nativeUnattestedPerNetwork = 5;

  /** Code sends per minute across every address before the brake refuses all of them and alerts operations. */
  @Int({
    min: 1,
    max: 1_000_000,
  })
  globalPerMinute = 120;

  /** The `Retry-After` (seconds) of every refusal, the same for each limit so none tells which one was hit. */
  @Int({
    min: 1,
    max: 86_400,
  })
  retryAfterSeconds = 600;
}

registerSchemas([[CodeSendLimitsOptions, CODE_SEND_LIMITS_CONFIG_SCHEMA]]);
