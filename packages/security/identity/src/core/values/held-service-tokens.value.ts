/**
 * Stackra file contract:
 * Purpose: `HeldServiceTokens`, the per-audience token cache a `ServiceTokens` driver keeps: it refuses an audience
 *          that is not a project id, reuses a token until `skewSeconds` before it expires, and lets callers asking for
 *          one audience at once share one request.
 * Boundary: process-local (one per driver instance, which the container keeps as a singleton); a failed request keeps
 *           nothing, so the next call asks again. Tokens stay in this instance and are never logged. The audience check
 *           sits here, before any request, so nothing can be added to a token request's scope by either driver.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3 and its 2026-11-07 amendment, point 1); STA-2558; STA-3567.
 */
import type { Clock } from "@stackra/contracts";

import { SERVICE_TOKEN_AUDIENCE } from "#core/constants/service-token-audience.constant";
import type { IssuedServiceToken } from "#core/types/issued-service-token.type";

/** A token and when it stops being reused, in epoch milliseconds. */
interface Held {
  readonly token: string;
  readonly renewAt: number;
}

/**
 * Tokens by audience.
 *
 * @example
 * const held = new HeldServiceTokens(clock, 60);
 * const token = await held.for(audience, () => requestServiceToken(issuer, form, options));
 */
export class HeldServiceTokens {
  /** Audience to its token. */
  private readonly held = new Map<string, Held>();

  /** Audience to the request already under way for it. */
  private readonly pending = new Map<string, Promise<string>>();

  /**
   * @param clock - the clock expiry is measured against.
   * @param skewSeconds - how long before expiry a token is renewed instead of reused.
   */
  constructor(
    private readonly clock: Clock,
    private readonly skewSeconds: number,
  ) {}

  /**
   * The held token for `audience`, or the one `request` answers, which is then held.
   *
   * @throws TypeError when `audience` is not a project id; `request` is never called then.
   * @throws whatever `request` throws; nothing is held then.
   */
  for(audience: string, request: () => Promise<IssuedServiceToken>): Promise<string> {
    if (!SERVICE_TOKEN_AUDIENCE.test(audience))
      return Promise.reject(
        new TypeError(`a service token audience is a project id, got ${audience}`),
      );
    const kept = this.held.get(audience);
    if (kept !== undefined && kept.renewAt > this.clock.now().getTime())
      return Promise.resolve(kept.token);
    let under = this.pending.get(audience);
    if (under === undefined) {
      under = request()
        .then(({ token, seconds }) => {
          const renewAt = this.clock.now().getTime() + (seconds - this.skewSeconds) * 1000;
          this.held.set(audience, { token, renewAt });
          return token;
        })
        .finally(() => this.pending.delete(audience));
      this.pending.set(audience, under);
    }
    return under;
  }
}
