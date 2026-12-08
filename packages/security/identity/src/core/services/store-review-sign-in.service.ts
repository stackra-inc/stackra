/**
 * Stackra file contract:
 * Purpose: `StoreReviewSignInService`, the store review sign-in (STA-3694, lifted from tanel-hq/agentic's create-auth
 *          review path): App Review and Google Play review cannot receive a mailed code or pass a bot check, so one
 *          configured review address signs in with a fixed code from the secret store instead. `isReviewAddress`
 *          tells the host's send handler to skip the bot check and the mail for that address only; `verify` checks a
 *          typed code: the feature must be on with a well-formed code (it fails closed), the review address's checks
 *          are limited per minute and per day across every network address together (the code never changes, so the
 *          daily cap is what keeps a guesser from finding it), and the code is compared in constant time.
 * Boundary: over `StoreReviewSignInConfig` (address setting, code secret), `@stackra/actions`' `RateLimitStore` and
 *           `AuditTrail` ports, the contracts' `Logger` and `Clock`. Every check writes one audit entry (`ok` or
 *           `refused` with its reason code); a refused check throws the one `StoreReviewSignInRefusedError`, whatever
 *           the cause (wrong code, other address, feature off, code missing or malformed), so nothing says which.
 *           Neither the address nor a code ever reaches an audit entry, a log line, an error or a counter key. It
 *           opens no session and grants nothing: on `verify` passing, the host signs the review account in through
 *           its ordinary path, so the reviewer's session has the same limits and permissions as any member's.
 * Runtime: isomorphic
 * Governing contract: STA-3694; ADR 0136 (decision 5: every attempt audited); ADR 0217 (decision 2: token buckets);
 *                     ADR 0140; ADR 0173.
 */
import type { AuditTrail, RateLimitStore } from "@stackra/actions/contracts";
import { Service } from "@stackra/container";
import { ActorKind, ApiArea } from "@stackra/contracts";
import type { Clock, Logger } from "@stackra/contracts";
import { RateLimitedError } from "@stackra/errors";

import type { StoreReviewSignInConfig } from "#config/store-review-sign-in.config";
import { STORE_REVIEW_SIGN_IN_AUDIT_KEY } from "#core/constants/store-review-sign-in-audit-key.constant";
import { STORE_REVIEW_SIGN_IN_CODE_NOT_READY } from "#core/constants/store-review-sign-in-code-not-ready.constant";
import { STORE_REVIEW_SIGN_IN_REFUSED } from "#core/constants/store-review-sign-in-refused.constant";
import { StoreReviewSignInRefusedError } from "#core/errors/store-review-sign-in-refused.error";
import { randomToken } from "#core/functions/random-token.function";

/** The counter key of the review address's checks per minute; a fixed key, never the address. */
const CHECKS_KEY = "identity.store_review_sign_in:checks";

/** The counter key of the review address's checks per day; a fixed key, never the address. */
const CHECKS_DAY_KEY = "identity.store_review_sign_in:checks_day";

/** Seconds in the day `checksPerDay` refills over. */
const DAY_SECONDS = 86_400;

/** Why a check was refused; written to the audit entry and the log, never answered. */
type Reason = "feature_off" | "code_not_ready" | "other_address" | "wrong_code" | "rate_limited";

/** The encoder of the compared values. */
const encoder = new TextEncoder();

/**
 * Whether `typed` equals `expected`, in time that depends on neither: both go through HMAC-SHA-256 under a fresh random
 * key and `crypto.subtle.verify` compares the tags in constant time, so neither the length nor the first differing
 * digit shows in the timing.
 */
async function sameCode(expected: string, typed: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    "raw",
    crypto.getRandomValues(new Uint8Array(32)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  const tag = await crypto.subtle.sign("HMAC", key, encoder.encode(expected));
  return crypto.subtle.verify("HMAC", key, tag, encoder.encode(typed));
}

/**
 * The store review sign-in's address test and code check.
 *
 * @example
 * // send handler: skip the bot check and the mail for the review address only
 * if (review.isReviewAddress(body.email)) return accepted();
 * // verify handler: the review address never falls back to a mailed code
 * if (review.isReviewAddress(body.email)) {
 *   await review.verify(body.email, body.code); // throws StoreReviewSignInRefusedError or RateLimitedError
 *   return openSessionFor(body.email); // the ordinary member session
 * }
 */
export class StoreReviewSignInService extends Service {
  /** The review address, the code and the limits. */
  private readonly config: StoreReviewSignInConfig;

  /** The token bucket of the review address's checks. */
  private readonly store: RateLimitStore;

  /** Where every check is audited. */
  private readonly audit: AuditTrail;

  /** Where refusals and a missing code are logged. */
  private readonly logger: Logger;

  /** The current time. */
  private readonly clock: Clock;

  /**
   * @param config - the review address, the review code secret and the limits.
   * @param store - the token buckets (the review address's checks per minute).
   * @param audit - the audit store; every check writes one entry.
   * @param logger - the alert path for a missing code and the refusals.
   * @param clock - the current time.
   */
  constructor(
    config: StoreReviewSignInConfig,
    store: RateLimitStore,
    audit: AuditTrail,
    logger: Logger,
    clock: Clock,
  ) {
    super();
    this.config = config;
    this.store = store;
    this.audit = audit;
    this.logger = logger;
    this.clock = clock;
  }

  /**
   * Whether `address` is the configured review address (trimmed, without regard to case). False while the feature is
   * off. True even while the code is missing: the host must then send the address to `verify`, which refuses it, so the
   * review address never falls back to a mailed code.
   */
  isReviewAddress(address: unknown): boolean {
    const review = this.config.address.trim().toLowerCase();
    return review !== "" && typeof address === "string" && address.trim().toLowerCase() === review;
  }

  /**
   * Checks the code typed for `address`; resolves when it is the review code, and audits the check either way.
   *
   * @param address - the address the reviewer typed.
   * @param typed - the code the reviewer typed.
   * @throws StoreReviewSignInRefusedError - every refused check, whatever the cause.
   * @throws RateLimitedError - the review address's checks for this minute or this day are spent.
   */
  async verify(address: unknown, typed: unknown): Promise<void> {
    const at = this.clock.now();
    const reason = await this.refusalOf(address, typed, at);
    await this.record(at, reason);
    if (reason === null) return;
    this.logger.warn(STORE_REVIEW_SIGN_IN_REFUSED, { reason });
    if (reason === "rate_limited") throw RateLimitedError.create({ retryAfterMs: 60_000 });
    throw StoreReviewSignInRefusedError.create();
  }

  /** Why the check fails, or `null` when it passes; checks in an order that never compares a code it should not. */
  private async refusalOf(address: unknown, typed: unknown, at: Date): Promise<Reason | null> {
    if (this.config.address.trim() === "") return "feature_off";
    if (!this.isReviewAddress(address)) return "other_address";
    const code = this.config.code.trim();
    if (!new RegExp(`^[0-9]{${String(this.config.codeLength)}}$`).test(code)) {
      this.logger.error(STORE_REVIEW_SIGN_IN_CODE_NOT_READY, {
        codeLength: this.config.codeLength,
      });
      return "code_not_ready";
    }
    const perMinute = this.config.checksPerMinute;
    const perDay = this.config.checksPerDay;
    // Both buckets are spent on every check, so a refused one still counts against the day.
    const decisions = await Promise.all([
      this.store.take(CHECKS_KEY, { capacity: perMinute, tokensPerSecond: perMinute / 60 }, at),
      this.store.take(
        CHECKS_DAY_KEY,
        { capacity: perDay, tokensPerSecond: perDay / DAY_SECONDS },
        at,
      ),
    ]);
    if (decisions.some((decision) => !decision.allowed)) return "rate_limited";
    const matches = typeof typed === "string" && (await sameCode(code, typed.trim()));
    return matches ? null : "wrong_code";
  }

  /** Writes the audit entry of one check: the outcome and the reason code, never the address or a code. */
  private async record(at: Date, reason: Reason | null): Promise<void> {
    await this.audit.record({
      call: {
        callId: `review_${randomToken()}`,
        type: StoreReviewSignInService,
        kind: "action",
        key: STORE_REVIEW_SIGN_IN_AUDIT_KEY,
        actor: { kind: ActorKind.Anonymous, id: "anon_store_review" },
        area: ApiArea.Public,
      },
      at,
      outcome: reason === null ? "ok" : "refused",
      ...(reason === null ? {} : { code: `store_review_sign_in_${reason}` }),
      fields: { storeReview: true },
    });
  }
}
