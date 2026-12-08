/**
 * Stackra file contract:
 * Purpose: unit tests of `NativeBffService` (STA-3684): a native start binds the app's S256 challenge and returns to
 *          the configured https link; the callback mints a one-time code instead of a cookie and redirects with the
 *          code only (no session in the URL); the exchange takes the code and the verifier once and sets the session
 *          cookie; a replayed code, a wrong verifier and an expired code are the one refusal and end the session at the
 *          provider; an exchange without the CSRF header is a 403 that leaves the code unspent; a start without a
 *          link or with a malformed challenge is refused; a browser start is unchanged; and the config refuses a
 *          custom-scheme link.
 * Boundary: test only; `fetch` is stubbed as the provider, `IdpAdmin` and `NativeSignInCodes` are the memory drivers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3684; RFC 7636.
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import type { Url } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BffConfig } from "#config/bff.config";
import { IdentityConfig } from "#config/identity.config";
import { BFF_CONFIG_SCHEMA } from "#core/constants/bff-config-schema.constant";
import { IDENTITY_CLAIMS } from "#core/constants/identity-claims.constant";
import { MemoryIdpAdminDriver } from "#core/drivers/memory-idp-admin.driver";
import { MemoryNativeSignInCodesDriver } from "#core/drivers/memory-native-sign-in-codes.driver";
import { base64UrlOf } from "#core/functions/base64-url-of.function";
import { codeChallengeOf } from "#core/functions/code-challenge-of.function";
import { randomToken } from "#core/functions/random-token.function";
import { NativeBffService } from "#node/services/native-bff.service";

const ISSUER = "https://id.acme.example";

const CLIENT_ID = "312909075212468632";

const API = "https://api.acme.example/api/auth";

const APP = "https://console.acme.example";

/** The provider's discovery document. */
const DISCOVERY = {
  issuer: ISSUER,
  authorization_endpoint: `${ISSUER}/oauth/v2/authorize`,
  token_endpoint: `${ISSUER}/oauth/v2/token`,
  end_session_endpoint: `${ISSUER}/oidc/v1/end_session`,
};

/** The base64url JSON of one JWT part. */
function part(value: unknown): string {
  return base64UrlOf(new TextEncoder().encode(JSON.stringify(value)));
}

/** An unsigned JWT with `payload`. */
function jwt(payload: unknown): string {
  return `${part({ alg: "RS256" })}.${part(payload)}.signature`;
}

/** One token request the provider saw. */
interface Seen {
  readonly form: URLSearchParams;
  readonly authorization: string | null;
}

/** Stubs `fetch` as the provider; `token` answers the token endpoint. */
function stubProvider(token: (form: URLSearchParams) => Response): Seen[] {
  const seen: Seen[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      if (request.url === `${ISSUER}/.well-known/openid-configuration`)
        return Response.json(DISCOVERY);
      if (request.url === DISCOVERY.token_endpoint) {
        const form = new URLSearchParams(await request.text());
        seen.push({ form, authorization: request.headers.get("authorization") });
        return token(form);
      }
      return new Response(null, { status: 404 });
    }),
  );
  return seen;
}

/** The secret store holding the BFF's client secret and cookie key. */
const SECRETS = new (class extends SecretStore {
  get(name: string): string | undefined {
    if (name === "IDENTITY_BFF_CLIENT_SECRET") return "client-secret";
    if (name === "IDENTITY_BFF_COOKIE_KEY") return "k".repeat(40);
    return undefined;
  }
})();

const LINK = "https://app.acme.example/auth/callback";

/** A native service, its provider admin and codes for the issuer, client, origins and link above. */
function setup(link: Url | "" = LINK) {
  const idp = new MemoryIdpAdminDriver();
  const identity = buildConfig(IdentityConfig, {
    values: { issuer: ISSUER, clientId: CLIENT_ID },
  });
  const config = buildConfig(BffConfig, {
    values: {
      redirectUri: `${API}/callback`,
      returnOrigins: [APP, "https://*.acme.example"],
      nativeCallbackUrl: link,
    },
    secrets: SECRETS,
  });
  const codes = new MemoryNativeSignInCodesDriver();
  const service = new NativeBffService(identity, config, idp, codes);
  return { idp, codes, service };
}

/** The `Set-Cookie` values of `response`. */
function cookiesOf(response: Response): string[] {
  return response.headers.getSetCookie();
}

/** The `name=value` pair of the cookie `name` set by `response`, for a later `Cookie` header. */
function pairOf(response: Response, name: string): string {
  const cookie = cookiesOf(response).find((value) => value.startsWith(`${name}=`));
  if (cookie === undefined) throw new Error(`No ${name} cookie`);
  return cookie.split(";")[0] ?? "";
}

/** A GET of one BFF route with `cookie`. */
function get(route: string, cookie = ""): Request {
  return new Request(`${API}/${route}`, cookie === "" ? {} : { headers: { cookie } });
}

/** Valid ID token claims for `nonce`, with `claims` over them. */
function idToken(nonce: string, claims: Record<string, unknown> = {}): string {
  return jwt({
    iss: ISSUER,
    aud: [CLIENT_ID],
    exp: Math.floor(Date.now() / 1000) + 600,
    nonce,
    sid: "ses_1",
    [IDENTITY_CLAIMS.userId]: "usr_01j9z3k4m5n6p7q8r9s0t1v2w3",
    email: "rana@acme.example",
    name: "Rana",
    ...claims,
  });
}

/** A native start with a fresh verifier, answered by the provider; the callback's response and the verifier. */
async function nativeSignIn(service: NativeBffService, challengeOf = codeChallengeOf) {
  const verifier = randomToken();
  let nonce = "";
  stubProvider(() => Response.json({ id_token: idToken(nonce) }));
  const login = await service.handle(
    get(`login?client=native&challenge=${await challengeOf(verifier)}`),
  );
  const authorize = new URL(login.headers.get("location") ?? "");
  nonce = authorize.searchParams.get("nonce") ?? "";
  const flow = pairOf(login, "__Host-stackra_session_flow");
  const callback = await service.handle(
    get(`callback?code=code-1&state=${authorize.searchParams.get("state") ?? ""}`, flow),
  );
  return { callback, verifier };
}

/** The exchange request for `code` and `verifier`. */
function exchange(code: string, verifier: string): Request {
  return new Request(`${API}/exchange`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-stackra-csrf": "1" },
    body: JSON.stringify({ code, verifier }),
  });
}

/** The one-time code on a callback's redirect. */
function codeOf(callback: Response): string {
  return new URL(callback.headers.get("location") ?? "").searchParams.get("code") ?? "";
}

describe("NativeBffService", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("hands a native sign-in to the app's link with a one-time code and no session cookie", async () => {
    const { service } = setup();
    const { callback } = await nativeSignIn(service);
    expect(callback.status).toBe(302);
    const location = new URL(callback.headers.get("location") ?? "");
    expect(`${location.origin}${location.pathname}`).toBe(LINK);
    expect([...location.searchParams.keys()]).toEqual(["code"]);
    expect(cookiesOf(callback).some((cookie) => cookie.startsWith("__Host-stackra_session="))).toBe(
      false,
    );
  });

  it("exchanges the code with its verifier once and sets the session cookie", async () => {
    const { service, idp } = setup();
    const { callback, verifier } = await nativeSignIn(service);
    const answer = await service.handle(exchange(codeOf(callback), verifier));
    expect(answer.status).toBe(200);
    expect(((await answer.json()) as { user: { email: string } }).user.email).toBe(
      "rana@acme.example",
    );
    expect(cookiesOf(answer)[0]).toMatch(
      /^__Host-stackra_session=[^;]+; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/,
    );
    // the replay is refused and ends the session it named
    const ended = vi.spyOn(idp, "endSession");
    const replay = await service.handle(exchange(codeOf(callback), verifier));
    expect(replay.status).toBe(400);
    expect(await replay.json()).toEqual({ code: "native_sign_in_refused" });
    expect(ended).toHaveBeenCalledWith("ses_1");
  });

  it("refuses a wrong verifier and ends the session", async () => {
    const { service, idp } = setup();
    const { callback } = await nativeSignIn(service);
    const ended = vi.spyOn(idp, "endSession");
    const answer = await service.handle(exchange(codeOf(callback), randomToken()));
    expect(answer.status).toBe(400);
    expect(cookiesOf(answer)).toEqual([]);
    expect(ended).toHaveBeenCalledWith("ses_1");
  });

  it("refuses an exchange without the CSRF header before it claims the code", async () => {
    const { service } = setup();
    const { callback, verifier } = await nativeSignIn(service);
    // a cross-site text/plain form: no preflight, no custom header
    const forged = await service.handle(
      new Request(`${API}/exchange`, {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify({ code: codeOf(callback), verifier }),
      }),
    );
    expect(forged.status).toBe(403);
    expect(cookiesOf(forged)).toEqual([]);
    // the code was not spent: the app's own exchange still works
    expect((await service.handle(exchange(codeOf(callback), verifier))).status).toBe(200);
  });

  it("refuses an expired code", async () => {
    const { service } = setup();
    const { callback, verifier } = await nativeSignIn(service);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 61_000);
    expect((await service.handle(exchange(codeOf(callback), verifier))).status).toBe(400);
  });

  it("refuses an unknown or malformed code with the same answer", async () => {
    const { service } = setup();
    const unknown = await service.handle(exchange(randomToken(), randomToken()));
    const malformed = await service.handle(exchange("short", "short"));
    expect([unknown.status, malformed.status]).toEqual([400, 400]);
    expect(await unknown.json()).toEqual(await malformed.json());
  });

  it("refuses a native start with a malformed challenge or without a link", async () => {
    const { service } = setup();
    expect((await service.handle(get("login?client=native&challenge=abc"))).status).toBe(400);
    const off = setup("").service;
    expect(
      (
        await off.handle(
          get(`login?client=native&challenge=${await codeChallengeOf(randomToken())}`),
        )
      ).status,
    ).toBe(400);
  });

  it("keeps a browser sign-in as the base service does", async () => {
    let nonce = "";
    stubProvider(() => Response.json({ id_token: idToken(nonce) }));
    const { service } = setup();
    const login = await service.handle(get("login?returnTo=%2Fsettings"));
    const authorize = new URL(login.headers.get("location") ?? "");
    nonce = authorize.searchParams.get("nonce") ?? "";
    const callback = await service.handle(
      get(
        `callback?code=code-1&state=${authorize.searchParams.get("state") ?? ""}`,
        pairOf(login, "__Host-stackra_session_flow"),
      ),
    );
    expect(callback.headers.get("location")).toBe(`${APP}/settings`);
    expect(cookiesOf(callback).some((cookie) => cookie.startsWith("__Host-stackra_session="))).toBe(
      true,
    );
  });

  it("takes only an https link, never a custom scheme", () => {
    expect(BFF_CONFIG_SCHEMA.safeParse({ nativeCallbackUrl: "acme://auth/callback" }).success).toBe(
      false,
    );
    expect(BFF_CONFIG_SCHEMA.safeParse({ nativeCallbackUrl: LINK }).success).toBe(true);
  });
});
