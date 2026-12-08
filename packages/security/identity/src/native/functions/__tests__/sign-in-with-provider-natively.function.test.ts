/**
 * Stackra file contract:
 * Purpose: unit tests of `signInWithProviderNatively` (STA-3684): it opens the native start with an S256 challenge of a
 *          fresh verifier and the provider's scope, waits on the app's verified link, exchanges the code with the
 *          verifier that hashes to the challenge, and answers the user; a closed session answers `undefined`; a link
 *          without a code and a refused exchange throw `SignInCancelledError`.
 * Boundary: test only; `expo-web-browser` is replaced by a stand-in and the fetch is a recorder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3684.
 */
import { describe, expect, it } from "@stackra/testing";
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

describe("signInWithProviderNatively", () => {
  it("starts with an S256 challenge and exchanges the code with its verifier", async () => {
    session.opened.length = 0;
    session.result = { type: "success", url: `${LINK}?code=c0de` };
    const calls: { url: string; body: { code: string; verifier: string } }[] = [];
    const send = vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return Response.json({ user: USER });
    });
    const user = await signInWithProviderNatively({
      bff: `${BFF}/`,
      callbackUrl: LINK,
      scope: "urn:zitadel:iam:org:idp:id:google",
      fetch: send as unknown as typeof fetch,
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
        fetch: refuse as unknown as typeof fetch,
      }),
    ).rejects.toBeInstanceOf(SignInCancelledError);
  });
});
