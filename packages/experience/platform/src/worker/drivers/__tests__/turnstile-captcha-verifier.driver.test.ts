/**
 * Stackra file contract:
 * Purpose: unit tests of `TurnstileCaptchaVerifierDriver`: it posts the token, secret and address to siteverify and
 *          answers its verdict; an empty or over-long token fails without a call; a missing secret, an HTTP error or
 *          an answer without a verdict throws; a siteverify that never answers is given up at
 *          `CaptchaConfig.verifyTimeout` with `RequestTimedOutError` (`outboundFetch`, ADR 0260 amendment 2026-12-09).
 * Boundary: test only; `fetch` is stubbed (one `Request` per call, as `outboundFetch` sends it), the secret store
 *           answers a test value by name, and the timeout runs on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0173 (secrets by name); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError } from "@stackra/transport";
import { vi } from "vitest";

import { CaptchaConfig } from "#config/captcha.config";
import { CaptchaVerifier } from "#contracts/ports/captcha-verifier.port";
import { TurnstileCaptchaVerifierDriver } from "#worker/drivers/turnstile-captcha-verifier.driver";

/** A secret store answering from `values`. */
function storeOf(values: Readonly<Record<string, string>>): SecretStore {
  return Object.assign(Object.create(SecretStore.prototype) as SecretStore, {
    get: (name: string) => values[name],
  });
}

/** Stubs `fetch` with one JSON answer and returns the mock; each call is the one `Request` `outboundFetch` sends. */
function answer(body: unknown, status = 200) {
  const fetchMock = vi.fn(
    async (_request: Request) => new Response(JSON.stringify(body), { status }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** The driver over `secrets` and the default `CaptchaConfig` (or `values`). */
function captchaOf(store: SecretStore, values: { verifyTimeout?: Duration } = {}) {
  return new TurnstileCaptchaVerifierDriver(store, buildConfig(CaptchaConfig, { values }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("TurnstileCaptchaVerifierDriver", () => {
  const secrets = storeOf({ TURNSTILE_SECRET_KEY: "test-turnstile-secret" });

  it("answers siteverify's verdict for the token, secret and address", async () => {
    const fetchMock = answer({ success: true });
    const captcha = captchaOf(secrets);
    expect(captcha).toBeInstanceOf(CaptchaVerifier);
    expect(await captcha.verify("token-1", "203.0.113.7")).toBe(true);
    const request = fetchMock.mock.calls[0]?.[0] as Request;
    expect(request.url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(request.method).toBe("POST");
    // The Workers types give `Request.formData()` a FormData without the DOM's `get`; the value is the platform's own.
    const form = (await request.formData()) as unknown as globalThis.FormData;
    expect(form.get("response")).toBe("token-1");
    expect(form.get("secret")).toBe("test-turnstile-secret");
    expect(form.get("remoteip")).toBe("203.0.113.7");
    answer({ success: false, "error-codes": ["invalid-input-response"] });
    expect(await captcha.verify("token-2")).toBe(false);
  });

  it("fails an empty or over-long token without a call", async () => {
    const fetchMock = answer({ success: true });
    const captcha = captchaOf(secrets);
    expect(await captcha.verify("")).toBe(false);
    expect(await captcha.verify("x".repeat(2049))).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws on a missing secret, an HTTP error and an answer without a verdict", async () => {
    await expect(captchaOf(storeOf({})).verify("t")).rejects.toThrow(/TURNSTILE_SECRET_KEY/);
    answer({}, 500);
    await expect(captchaOf(secrets).verify("t")).rejects.toThrow(/HTTP 500/);
    answer({ ok: 1 });
    await expect(captchaOf(secrets).verify("t")).rejects.toThrow(/verdict/);
  });

  it("gives up a siteverify that never answers at verifyTimeout with RequestTimedOutError", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      let sent = 0;
      // Never answers; rejects as the platform does once outboundFetch aborts the request's signal.
      vi.stubGlobal(
        "fetch",
        (request: Request) =>
          new Promise<Response>((_resolve, reject) => {
            sent += 1;
            request.signal.addEventListener("abort", () => reject(request.signal.reason), {
              once: true,
            });
          }),
      );
      const refused = captchaOf(secrets, { verifyTimeout: Duration.seconds(2) })
        .verify("token-1")
        .catch((error: unknown) => error);
      let settled = false;
      void refused.then(() => {
        settled = true;
      });
      await vi.advanceTimersByTimeAsync(1999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(isRefusal(await refused, RequestTimedOutError)).toBe(true);
      // A POST is sent once.
      expect(sent).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
