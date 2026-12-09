/**
 * Stackra file contract:
 * Purpose: unit tests of `signInWithProviderNatively` (STA-3684): it opens the native start with an S256 challenge of a
 *          fresh verifier and the provider's scope, waits on the app's verified link, exchanges the code with the
 *          verifier that hashes to the challenge, and answers the user; a closed session answers `undefined`; a link
 *          without a code and a refused exchange throw `SignInCancelledError`; an exchange that never answers is given up
 *          at `timeout` with `RequestTimedOutError` (`outboundFetch`, ADR 0260 amendment 2026-12-09).
 * Boundary: test only; `expo-web-browser` is replaced by a stand-in and the terminal fetch is a recorder of the one
 *           `Request` `outboundFetch` sends; the timeout runs on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3684; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError } from "@stackra/transport";
import type { Transport } from "@stackra/transport";
import { vi } from "vitest";

import { SignInCancelledError } from "#core/errors/sign-in-cancelled.error";
import { codeChallengeOf } from "#core/functions/code-challenge-of.function";
import { signInWithProviderNatively } from "#native/functions/sign-in-with-provider-natively.function";

const session = vi.hoisted(() => ({
  opened: [] as { url: string; redirect: string }[],
  result: { type: "cancel" } as { type: string; url?: string },
}));

vi.mock("expo-web-browser", () => ({
  openAuthSessionAsync: vi.fn(async (url: string, redirect: string) => {
    session.opened.push({ url, redirect });
    return session.result;
  }),
}));

const BFF = "https://api.acme.example/api/auth";
const LINK = "https://app.acme.example/auth/callback";
/** A BFF that refuses every exchange. */
async function refuse(): Promise<Response> {
  return Response.json({ code: "native_sign_in_refused" }, { status: 400 });
}

const USER = { id: "usr_01j9z3k4m5n6p7q8r9s0t1v2w3", email: "rana@acme.example" };

/**
 * Resolves once `sent()` reaches one, checking on each turn of the event loop. Unlike `vi.waitFor`, it never moves
 * the fake clock, so a timeout started with the request still has its whole configured time ahead of it.
 */
async function untilSent(sent: () => number): Promise<void> {
  if (sent() >= 1) return;
  await new Promise((resolve) => {
    setImmediate(resolve);
  });
  return untilSent(sent);
}

describe("signInWithProviderNatively", () => {
  it("starts with an S256 challenge and exchanges the code with its verifier", async () => {
    session.opened.length = 0;
    session.result = { type: "success", url: `${LINK}?code=c0de` };
    const calls: { url: string; body: { code: string; verifier: string } }[] = [];
    const send = vi.fn(async (request: Request) => {
      calls.push({ url: request.url, body: JSON.parse(await request.text()) });
      return Response.json({ user: USER });
    });
    const user = await signInWithProviderNatively({
      bff: `${BFF}/`,
      callbackUrl: LINK,
      scope: "urn:zitadel:iam:org:idp:id:google",
      fetch: send,
    });
    expect(user).toEqual(USER);
    const opened = new URL(session.opened[0]?.url ?? "");
    expect(`${opened.origin}${opened.pathname}`).toBe(`${BFF}/login`);
    expect(opened.searchParams.get("client")).toBe("native");
    expect(opened.searchParams.get("scope")).toBe("urn:zitadel:iam:org:idp:id:google");
    expect(session.opened[0]?.redirect).toBe(LINK);
    expect(calls[0]?.url).toBe(`${BFF}/exchange`);
    expect(calls[0]?.body.code).toBe("c0de");
    expect(await codeChallengeOf(calls[0]?.body.verifier ?? "")).toBe(
      opened.searchParams.get("challenge"),
    );
  });

  it("answers undefined when the user closed the session", async () => {
    session.result = { type: "cancel" };
    await expect(
      signInWithProviderNatively({ bff: BFF, callbackUrl: LINK }),
    ).resolves.toBeUndefined();
  });

  it("throws SignInCancelledError for a link without a code or a refused exchange", async () => {
    session.result = { type: "success", url: `${LINK}?sign_in_error=1` };
    await expect(
      signInWithProviderNatively({ bff: BFF, callbackUrl: LINK }),
    ).rejects.toBeInstanceOf(SignInCancelledError);
    session.result = { type: "success", url: `${LINK}?code=c0de` };
    await expect(
      signInWithProviderNatively({
        bff: BFF,
        callbackUrl: LINK,
        fetch: refuse,
      }),
    ).rejects.toBeInstanceOf(SignInCancelledError);
  });

  it("gives up an exchange that never answers at the timeout with RequestTimedOutError", async () => {
    session.result = { type: "success", url: `${LINK}?code=c0de` };
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      let sent = 0;
      // Never answers; rejects as the platform does once outboundFetch aborts the request's signal.
      const hanging: Transport = (request) =>
        new Promise((_resolve, reject) => {
          sent += 1;
          request.signal.addEventListener("abort", () => reject(request.signal.reason), {
            once: true,
          });
        });
      const signIn = signInWithProviderNatively({
        bff: BFF,
        callbackUrl: LINK,
        timeout: Duration.seconds(3),
        fetch: hanging,
      }).catch((error: unknown) => error);
      // The challenge is real Web Crypto: wait until the exchange is out before moving the clock.
      await untilSent(() => sent);
      let settled = false;
      void signIn.then(() => {
        settled = true;
      });
      await vi.advanceTimersByTimeAsync(2999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const error = await signIn;
      expect(isRefusal(error, RequestTimedOutError)).toBe(true);
      // A POST is sent once.
      expect(sent).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
