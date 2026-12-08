/**
 * Stackra file contract:
 * Purpose: `CodeSendLimitsService`, the default server limits on emailed sign-in code sends (STA-3683, lifted from
 *          tanel-hq/agentic #168): codes per email address per short window (by client tier) and per day, sends per
 *          network address per short window (by client tier), and a global per-minute brake that refuses every send
 *          and alerts operations once a minute while it holds. Every refusal is the same `RateLimitedError` with the
 *          same `Retry-After`, so an answer never tells whether an account exists or which limit was hit.
 * Boundary: over `@stackra/actions`' `RateLimitStore` port (token buckets: each limit holds its number and refills it
 *           over its window, the window form of STA-3604's `rateLimit`), the contracts' `Logger` (the alert path) and
 *           `Clock`, under `CodeSendLimitsConfig`. The host calls `check` before it looks the address up or sends
 *           anything, and after its bot check (Turnstile on the web, device attestation on native), so a bot cannot
 *           spend a victim's quota and a known and an unknown address take the same path. The address reaches a
 *           counter key only as a SHA-256 and is never logged; an IPv6 network address counts as its `/64` prefix
 *           (`networkKeyOf`), since one caller holds the whole prefix. The buckets are taken in turn, per network
 *           first and the global brake last, and a refusal stops there, so a refused send spends nothing wider: one
 *           caller cannot trip the brake for every member with sends that were refused anyway. When the store fails
 *           the send goes ahead and the failure is logged (`identity_code_send_limits_unavailable`): the identity
 *           provider's own limit still holds, and a limit outage must not lock every member out.
 * Runtime: isomorphic
 * Governing contract: STA-3683; STA-3682 (the `native_unattested` tier); ADR 0217 (decision 2: token buckets);
 *                     ADR 0140 (one refusal envelope); ADR 0231 (log event codes).
 */
import type { RateLimitBucket, RateLimitStore } from "@stackra/actions/contracts";
import { Service } from "@stackra/container";
import type { Clock, Logger } from "@stackra/contracts";
import { RateLimitedError } from "@stackra/errors";

import type { CodeSendLimitsConfig } from "#config/code-send-limits.config";
import { CodeSendTier } from "#contracts/enums/code-send-tier.enum";
import { CODE_SEND_BRAKE } from "#core/constants/code-send-brake.constant";
import { CODE_SEND_LIMITED } from "#core/constants/code-send-limited.constant";
import { CODE_SEND_LIMITS_UNAVAILABLE } from "#core/constants/code-send-limits-unavailable.constant";
import { networkKeyOf } from "#core/functions/network-key-of.function";
import type { CodeSendRequest } from "#core/types/code-send-request.type";

/** The prefix of every counter key this service writes. */
const KEY = "identity.code_send";

/** Why a send was refused; logged as a field, never answered. */
type Reason = "global_brake" | "per_address" | "per_address_day" | "per_network";

/** The hex SHA-256 of the trimmed, lower-cased address, so no counter key holds the address itself. */
async function addressKey(address: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${KEY}:${address.trim().toLowerCase()}`),
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Checks one emailed sign-in code send against the default limits.
 *
 * @example
 * // in the host's send handler, after the bot check and before any account lookup:
 * await limits.check({ address: body.email, network: request.headers.get("cf-connecting-ip"), tier });
 * await sendCode(body.email); // only reached when no limit refused
 */
export class CodeSendLimitsService extends Service {
  /** The limits. */
  private readonly config: CodeSendLimitsConfig;

  /** The token buckets. */
  private readonly store: RateLimitStore;

  /** The alert path. */
  private readonly logger: Logger;

  /** The current time. */
  private readonly clock: Clock;

  /**
   * @param config - the send limits.
   * @param store - the token buckets (`memory` in one process, Valkey or Postgres across instances).
   * @param logger - where the brake alert and the refusals are written.
   * @param clock - the current time.
   */
  constructor(config: CodeSendLimitsConfig, store: RateLimitStore, logger: Logger, clock: Clock) {
    super();
    this.config = config;
    this.store = store;
    this.logger = logger;
    this.clock = clock;
  }

  /**
   * Counts one send of a code to `request.address` and refuses it when any limit is spent.
   *
   * @param request - the address, the caller's network address and the proven client tier.
   * @throws RateLimitedError - the one generic refusal, with the configured `Retry-After` and no bucket numbers.
   */
  async check(request: CodeSendRequest): Promise<void> {
    const config = this.config;
    const now = this.clock.now();
    const perAddress =
      request.tier === CodeSendTier.Web
        ? config.webPerAddress
        : request.tier === CodeSendTier.Native
          ? config.nativePerAddress
          : config.nativeUnattestedPerAddress;
    const perNetwork =
      request.tier === CodeSendTier.Web
        ? config.webPerNetwork
        : request.tier === CodeSendTier.Native
          ? config.nativePerNetwork
          : config.nativeUnattestedPerNetwork;
    // The strict tier counts on the native counters with lower limits, so proving the device later adds no quota.
    const group = request.tier === CodeSendTier.Web ? "web" : "native";
    // The buckets are taken one at a time, the narrowest first, and the first refusal stops the walk: a refused send
    // spends nothing in the wider buckets after it. Taken all at once, one network address hammering the endpoint
    // would drain the global brake with sends that were refused anyway (one caller signing every member out), and a
    // victim's daily quota with sends its short window had already refused.
    let reason: Reason | null = null;
    try {
      const address = await addressKey(request.address);
      const buckets: readonly (readonly [Reason, string, RateLimitBucket])[] = [
        ...(request.network === null
          ? []
          : [
              [
                "per_network",
                `${KEY}:${group}:network:${networkKeyOf(request.network)}`,
                { capacity: perNetwork, tokensPerSecond: perNetwork / config.windowSeconds },
              ] as const,
            ]),
        [
          "per_address",
          `${KEY}:${group}:address:${address}`,
          { capacity: perAddress, tokensPerSecond: perAddress / config.windowSeconds },
        ],
        [
          "per_address_day",
          `${KEY}:address_day:${address}`,
          {
            capacity: config.perAddressPerDay,
            tokensPerSecond: config.perAddressPerDay / config.dayWindowSeconds,
          },
        ],
        [
          "global_brake",
          `${KEY}:all`,
          { capacity: config.globalPerMinute, tokensPerSecond: config.globalPerMinute / 60 },
        ],
      ];
      for (const [cause, key, rule] of buckets) {
        // oxlint-disable-next-line no-await-in-loop -- reason: the next bucket is taken only after this one allowed
        const decision = await this.store.take(key, rule, now);
        if (!decision.allowed) {
          reason = cause;
          break;
        }
      }
    } catch (error) {
      this.logger.error(CODE_SEND_LIMITS_UNAVAILABLE, { tier: request.tier, cause: error });
      return;
    }
    if (reason === "global_brake") await this.alertBrake(request.tier, now);
    if (reason === null) return;
    this.logger.warn(CODE_SEND_LIMITED, { reason, tier: request.tier });
    // No `limit` or `remaining`: the bucket numbers would tell which limit refused.
    throw RateLimitedError.create({ retryAfterMs: config.retryAfterSeconds * 1000 });
  }

  /** Alerts operations about the brake, at most once a minute while it holds; the other refusals only log. */
  private async alertBrake(tier: CodeSendTier, now: Date): Promise<void> {
    const first = await this.store
      .take(`${KEY}:brake_alert`, { capacity: 1, tokensPerSecond: 1 / 60 }, now)
      .then((decision) => decision.allowed)
      .catch(() => true);
    if (first)
      this.logger.error(CODE_SEND_BRAKE, {
        tier,
        globalPerMinute: this.config.globalPerMinute,
      });
  }
}
