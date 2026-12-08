/**
 * Stackra file contract:
 * Purpose: unit tests of `ConsoleBffService` (STA-3699): a sign-in with an emailed code (`amr` `otp`) sets the
 *          session; a social sign-in (Google through the provider, no `otp`) and a token with no `amr` set none and go
 *          back with `sign_in_error=1`; a start that selects an external provider, names an `idp_hint` or asks for
 *          a native handoff is refused.
 * Boundary: test only; `fetch` is stubbed as the provider and `IdpAdmin` is the memory driver.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3699; RFC 8176.
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BffConfig } from "#config/bff.config";
import { IdentityConfig } from "#config/identity.config";
import { IDENTITY_CLAIMS } from "#core/constants/identity-claims.constant";
import { MemoryIdpAdminDriver } from "#core/drivers/memory-idp-admin.driver";
import { base64UrlOf } from "#core/functions/base64-url-of.function";
import { ConsoleBffService } from "#node/services/console-bff.service";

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

/** A service, its provider admin and helpers for the issuer, client and origins above. */
function setup() {
  const idp = new MemoryIdpAdminDriver();
  const identity = buildConfig(IdentityConfig, {
    values: { issuer: ISSUER, clientId: CLIENT_ID },
  });
  const config = buildConfig(BffConfig, {
    values: {
      redirectUri: `${API}/callback`,
      returnOrigins: [APP, "https://*.acme.example"],
    },
    secrets: SECRETS,
  });
  const service = new ConsoleBffService(identity, config, idp);
  return { idp, service };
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

/** A console sign-in whose ID token carries `claims`; resolves to the callback's response. */
async function consoleSignIn(service: ConsoleBffService, claims: Record<string, unknown>) {
  let nonce = "";
  stubProvider(() => Response.json({ id_token: idToken(nonce, claims) }));
  const login = await service.handle(get("login?returnTo=%2F"));
  const authorize = new URL(login.headers.get("location") ?? "");
  nonce = authorize.searchParams.get("nonce") ?? "";
  return service.handle(
    get(
      `callback?code=code-1&state=${authorize.searchParams.get("state") ?? ""}`,
      pairOf(login, "__Host-stackra_session_flow"),
    ),
  );
}

/** Whether `response` set the session cookie. */
function setsSession(response: Response): boolean {
  return cookiesOf(response).some((cookie) => cookie.startsWith("__Host-stackra_session="));
}

describe("ConsoleBffService", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("signs in with an emailed code", async () => {
    const { service } = setup();
    const callback = await consoleSignIn(service, { amr: ["otp"] });
    expect(callback.headers.get("location")).toBe(`${APP}/`);
    expect(setsSession(callback)).toBe(true);
  });

  it("refuses a social sign-in and a token with no method, with no session", async () => {
    for (const claims of [{ amr: ["user"] }, { amr: [] }, {}]) {
      const { service } = setup();
      const callback = await consoleSignIn(service, claims);
      expect(
        new URL(callback.headers.get("location") ?? "").searchParams.get("sign_in_error"),
      ).toBe("1");
      expect(setsSession(callback)).toBe(false);
    }
  });

  it("refuses a start that selects an external provider or a native handoff", async () => {
    const { service } = setup();
    stubProvider(() => new Response(null, { status: 500 }));
    for (const query of [
      "scope=urn%3Azitadel%3Aiam%3Aorg%3Aidp%3Aid%3A2846",
      "idp_hint=google",
      "client=native&challenge=x",
    ])
      expect((await service.handle(get(`login?returnTo=%2F&${query}`))).status).toBe(400);
    expect((await service.handle(get("login?returnTo=%2F"))).status).toBe(302);
  });
});
