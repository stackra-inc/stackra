/**
 * Stackra file contract:
 * Purpose: `NativeBffService`, the BFF with the native sign-in handoff (STA-3684, lifted from tanel-hq/agentic #167):
 *          an Expo app signs in with Google, GitHub or any provider the identity provider offers through the same web
 *          OAuth clients, with no new client. The app opens `login?client=native&challenge=<S256>` in an auth session;
 *          the unchanged callback verifies the sign-in, and instead of setting the browser's cookie mints a one-time
 *          code (hashed at rest, bound to the app's PKCE challenge, `BffConfig.nativeCodeSeconds`) and redirects only
 *          to `BffConfig.nativeCallbackUrl`, the app's verified https link. `POST exchange {code, verifier}` takes the
 *          code and the verifier once and answers the session cookie and the user.
 * Boundary: extends `BffService` through its hooks; a browser start is unchanged. The session never appears in a URL,
 *           only the code. The redirect goes to configuration, never to a request's URL, and only to an https link
 *           (a Universal Link and App Link: Runway serves `apple-app-site-association` and `assetlinks.json` for the
 *           app's `identity.links` hosts, so no other app can claim it; a custom scheme is refused by the schema). A
 *           wrong verifier, a replayed code or an expired code is the one `native_sign_in_refused` answer, and the
 *           session it named is ended at the provider. The host limits starts and exchanges at its edge (20 and 10 a
 *           minute per network address, as Tanel runs). `exchange` refuses a request without the CSRF header
 *           (`IdentityConfig.csrfHeader`, 403, as `logout` does), so a cross-site form cannot plant a session.
 *           Codes and verifiers are never logged. A failed callback is recorded as `BffService` records it (STA-3966);
 *           a native code store that fails at the handover is `completion_failed`.
 * Runtime: node
 * Governing contract: STA-3684; RFC 7636 (S256); ADR 0206 (decision 8); ADR 0439 (app links).
 */
import type { Container } from "@stackra/container";
import { z } from "zod";

import type { BffConfig } from "#config/bff.config";
import type { IdentityConfig } from "#config/identity.config";
import type { IdpAdmin } from "#contracts/index";
import type { NativeSignInCodes } from "#contracts/ports/native-sign-in-codes.port";
import { base64UrlOf } from "#core/functions/base64-url-of.function";
import { codeChallengeOf } from "#core/functions/code-challenge-of.function";
import { randomToken } from "#core/functions/random-token.function";
import { BffService } from "#node/services/bff.service";
import type { BffFlow } from "#node/types/bff-flow.type";
import type { BffLoginAdmission } from "#node/types/bff-login-admission.type";
import type { BffSession } from "#node/types/bff-session.type";

/** A PKCE S256 challenge or verifier: 43 to 128 base64url characters (RFC 7636 section 4.1 and 4.2). */
const PKCE = /^[A-Za-z0-9_-]{43,128}$/;

/** The exchange body. */
const EXCHANGE = z.object({
  code: z.string().regex(PKCE),
  verifier: z.string().regex(PKCE),
});

/** The one refusal of an exchange, whatever went wrong. */
const REFUSED = { code: "native_sign_in_refused" } as const;

/** The one 400 answer of a refused exchange. */
function refused(): Response {
  return Response.json(REFUSED, { status: 400 });
}

/** The base64url SHA-256 of a one-time code. */
async function hashOf(code: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return base64UrlOf(new Uint8Array(digest));
}

/**
 * The BFF routes plus the native handoff.
 *
 * @example
 * export class AuthController extends Controller({
 *   path: "/api/auth/*",
 *   public: { reason: "the sign-in flow; state, nonce, PKCE and the sealed cookie are its credential" },
 * }) {
 *   constructor(private readonly bff: NativeBffService) { super(); }
 *   handle(request: Request): Promise<Response> { return this.bff.handle(request); }
 * }
 */
export class NativeBffService extends BffService {
  /** Where the one-time codes live. */
  private readonly codes: NativeSignInCodes;

  /**
   * @param identity - the issuer, the client id, the scopes, the BFF mount and the CSRF header.
   * @param config - the BFF's secret, cookie key and name, URLs, lifetimes and the native link.
   * @param idp - ends the provider session on sign-out and on a refused exchange.
   * @param codes - where the one-time codes live.
   * @param container - the container a failed sign-in's `Logger`, `Metrics` and `AuditTrail` are read from, each only
   *   when bound (STA-3966).
   */
  constructor(
    identity: IdentityConfig,
    config: BffConfig,
    idp: IdpAdmin,
    codes: NativeSignInCodes,
    container?: Container,
  ) {
    super(identity, config, idp, container);
    this.codes = codes;
  }

  /** Answers one request under the BFF mount: the base routes, plus `POST exchange`. */
  override async handle(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname.slice(pathname.lastIndexOf("/") + 1) === "exchange")
      return request.method.toUpperCase() === "POST" ? this.exchange(request) : this.status(405);
    return super.handle(request);
  }

  /**
   * Takes a one-time code and its PKCE verifier once and answers the session cookie and `{ user }`; a request without
   * the CSRF header is a 403, every other failure is the one 400 `native_sign_in_refused`, and a code that was found
   * ends its session at the provider.
   */
  async exchange(request: Request): Promise<Response> {
    // The CSRF header first, as `logout` requires it: a page on another site can POST a JSON-shaped `text/plain` form
    // here without a preflight, which would sign the victim's browser in to the attacker's account (login CSRF). A
    // cross-site form cannot set a custom header, and the native helper always sends it.
    if ((request.headers.get(this.identity.csrfHeader) ?? "") === "") return this.status(403);
    const body = EXCHANGE.safeParse(await request.json().catch(() => undefined));
    if (!body.success) return refused();
    const now = new Date();
    const claimed = await this.codes.claim(await hashOf(body.data.code), now);
    if (claimed === undefined) return refused();
    const isFresh = claimed.usedAt === undefined && claimed.expiresAt.getTime() > now.getTime();
    const isBound = (await codeChallengeOf(body.data.verifier)) === claimed.challenge;
    if (!isFresh || !isBound) {
      // A replay, a lapsed code or someone else's verifier: the session it named is no longer safe to keep.
      await this.idp.endSession(claimed.session.sid).catch(() => undefined);
      return refused();
    }
    const headers = new Headers({ "cache-control": "private, no-store" });
    headers.append("set-cookie", await this.sealSession(claimed.session));
    return Response.json({ user: claimed.session.user }, { headers });
  }

  /** Admits a native start (`client=native`) only with a well-formed challenge and a configured https link. */
  protected override admitLogin(query: URLSearchParams): BffLoginAdmission {
    if (query.get("client") !== "native") return super.admitLogin(query);
    const challenge = query.get("challenge") ?? "";
    const link = this.config.nativeCallbackUrl;
    if (!PKCE.test(challenge) || !link.startsWith("https://")) return "refused";
    return { challenge, returnTo: link };
  }

  /** A native attempt mints the one-time code and redirects to the app's link; a browser one sets the cookie. */
  protected override async completed(
    flow: BffFlow,
    session: BffSession,
    clearFlow: string,
  ): Promise<Response> {
    if (flow.challenge === undefined) return super.completed(flow, session, clearFlow);
    const code = randomToken();
    await this.codes.put({
      codeHash: await hashOf(code),
      challenge: flow.challenge,
      session,
      expiresAt: new Date(Date.now() + this.config.nativeCodeSeconds * 1000),
    });
    const back = new URL(flow.returnTo);
    back.searchParams.set("code", code);
    // Only the code travels: the browser of the auth session never gets the session cookie.
    return this.redirect(back.toString(), [clearFlow]);
  }
}
