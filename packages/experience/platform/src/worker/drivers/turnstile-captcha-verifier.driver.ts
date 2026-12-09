/**
 * Stackra file contract:
 * Purpose: `TurnstileCaptchaVerifierDriver` (`turnstile`), the `CaptchaVerifier` driver that checks a token with
 *          Cloudflare Turnstile's siteverify endpoint from a Worker or a Node service, with the secret `TURNSTILE_SECRET_KEY`.
 * Boundary: the secret is read by name from the `SecretStore` the runtime binds (runway syncs it from SOPS) and
 *           sent only to Cloudflare; it is never logged or returned. An empty or over-long token fails without a
 *           call. A missing secret, a failed call or an answer with no verdict throws, so it is never mistaken for a
 *           failed captcha. Each call goes through `outboundFetch`, waits at most `CaptchaConfig.verifyTimeout`
 *           (5 seconds by default, the auth-path timeout) and is sent once (a `POST`); past it the call throws the
 *           transport's `RequestTimedOutError`, never a failed captcha. It uses only `outboundFetch` and `FormData`, so
 *           it is also exported from `./node`.
 * Runtime: worker
 * Governing contract: ADR 0173 (secrets by name); ADR 0294 (decision 17: dependencies by type); ADR 0127 2026-10-24
 *                     note (`./worker` entry) and
 *                     2026-10-26 note (also from `./node`); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import type { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import { outboundFetch } from "@stackra/transport";

import type { CaptchaConfig } from "#config/captcha.config";
import { CaptchaVerifier } from "#contracts/ports/captcha-verifier.port";

/** Cloudflare's verification endpoint. */
const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** The longest token Turnstile issues. */
const MAX_TOKEN = 2048;

/**
 * Verifies captcha tokens with Cloudflare Turnstile.
 *
 * @example
 * // generated wiring, web worker
 * { port: CaptchaVerifier, candidates: { turnstile: () => import("@stackra/platform/worker").then((m) => m.TurnstileCaptchaVerifierDriver) } }
 * // generated wiring, Node service
 * { port: CaptchaVerifier, candidates: { turnstile: () => import("@stackra/platform/node").then((m) => m.TurnstileCaptchaVerifierDriver) } }
 */
export class TurnstileCaptchaVerifierDriver extends Driver(CaptchaVerifier) {
  /** Where `TURNSTILE_SECRET_KEY` is read from. */
  private readonly secrets: SecretStore;

  /** How long one verification may wait (`verifyTimeout`). */
  private readonly config: CaptchaConfig;

  /**
   * @param secrets - the runtime's secret store.
   * @param config - the verification timeout.
   */
  constructor(secrets: SecretStore, config: CaptchaConfig) {
    super();
    this.secrets = secrets;
    this.config = config;
  }

  /**
   * Turnstile's verdict on `token`.
   *
   * @throws Error when the secret is not bound, Cloudflare answers an error status, or it answers without a verdict.
   * @throws RequestTimedOutError when Cloudflare does not answer within `verifyTimeout`.
   * @throws UpstreamUnreachableError when Cloudflare cannot be reached.
   */
  async verify(token: string, remoteIp?: string): Promise<boolean> {
    if (token.length === 0 || token.length > MAX_TOKEN) return false;
    const secret = this.secrets.get("TURNSTILE_SECRET_KEY");
    if (secret === undefined) throw new Error("TURNSTILE_SECRET_KEY is not bound");
    const body = new FormData();
    body.set("secret", secret);
    body.set("response", token);
    if (remoteIp !== undefined) body.set("remoteip", remoteIp);
    const response = await outboundFetch(SITEVERIFY, {
      name: "platform.captcha.turnstile",
      // The configured wait: the sign-in or sign-up that asked waits on it.
      timeout: this.config.verifyTimeout,
      method: "POST",
      body,
    });
    if (!response.ok) throw new Error(`Turnstile answered HTTP ${response.status}`);
    const verdict: unknown = await response.json();
    const success = (verdict as { success?: unknown } | null)?.success;
    if (typeof success !== "boolean") throw new Error("Turnstile answered without a verdict");
    return success;
  }
}
