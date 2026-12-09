/**
 * Stackra file contract:
 * Purpose: `BffService`, the server half of `BffSessionStoreDriver`: the four BFF routes under
 *          `IdentityConfig.bffEndpoint`. `GET login` starts the OIDC authorization-code flow with PKCE (`S256`)
 *          against the issuer and keeps the state, nonce, verifier and return URL in a sealed, short-lived sign-in
 *          cookie; `GET callback` checks the state, exchanges the code, checks the ID token and sets the session
 *          cookie; `GET session` answers `{ user }` or 401 (`sessionOf`, public, is the same read for a host's
 *          raw endpoint that needs the caller); `POST logout` ends the provider session through
 *          `IdpAdmin.endSession`, clears the cookie and answers `{ redirectTo }`, the provider's end-session URL.
 * Boundary: no token leaves the server and none is kept: the session cookie holds the user and the provider session id
 *           (`sid`), sealed with AES-GCM under a key HKDF-derived from `BffConfig.cookieKey` (WebCrypto) with the
 *           cookie's name as associated data, so one cookie cannot stand in for the other. A cookie sealed under
 *           `BffConfig.previousCookieKey` still opens while a rotation runs; every new one is sealed under the current
 *           key (STA-3978, audit F6). A session is revocable (STA-3978, audit F2): `sessionOf` refuses one whose
 *           sealed claims are older than `BffConfig.claimsMinutes` (the app signs in again, silently while the
 *           provider session lives, so permissions are re-read), and one whose provider session `IdpAdmin.sessionActive`
 *           says has ended, asked at most every `BffConfig.sessionCheckSeconds` per process; sign-out elsewhere,
 *           `identity.session.end_user` and an administrator all end the provider session, so the cookie stops
 *           counting within that window. A provider that cannot answer is an outage (the error propagates), never a
 *           live session. Both cookies are `__Host-`, `HttpOnly; Secure;
 *           SameSite=Lax; Path=/`. A return URL is an in-app path (resolved on the first return origin) or a URL on
 *           a `BffConfig.returnOrigins` origin (`isOriginAllowed`); anything else is refused, never followed. A
 *           callback without the sign-in cookie, with another state, without a code, with a code the provider
 *           refuses (a replay is `invalid_grant`), or with an ID token whose issuer, audience, expiry, nonce or `sid`
 *           is wrong goes back to the return URL with `sign_in_error=1` and no session. The ID token comes straight
 *           from the token endpoint over TLS, so its signature is not checked (OpenID Connect Core 3.1.3.7, as
 *           `PkceSessionStoreDriver`). Logout requires the CSRF header `IdentityConfig.csrfHeader` (the host's
 *           `CsrfGuard` and `OriginGuard` run first; this is the same rule kept here); a failed `endSession` throws
 *           and keeps the cookie, so the sign-out can be tried again. The host serves it from a raw endpoint:
 *           `extends Controller({ path: "/api/auth/*" })` whose `handle` calls this one (identity cannot import
 *           @stackra/app, which depends on it). Three protected hooks let a surface narrow it without a setting a stray
 *           value could flip (STA-3684, STA-3699): `admitLogin` admits or refuses a sign-in start and may bind a
 *           native PKCE challenge and fix the return URL; `admitClaims` refuses a verified ID token a surface does not
 *           take; `completed` hands the verified session over (the browser cookie here; a native one-time code in
 *           `NativeBffService`). `ConsoleBffService` and `NativeBffService` are the two subclasses. Every failed
 *           callback is classified (`SignInFailureReason`, STA-3966) and recorded three ways, each through a port read
 *           from the optional `Container` only when it is bound, so a host without one still signs in: an
 *           `identity.sign_in.failed@1` audit entry (`refused`, code `sign_in_<reason>`), a warn log
 *           `identity_sign_in_failed` and the counter `identity.sign_in.failed` labelled `reason`. None carries a
 *           token, code, state or nonce. A provider outage or a failed handover also adds `sign_in_retry=1`, so the
 *           app can tell "try again" from a refusal; the reason itself is never answered.
 * Runtime: node
 * Governing contract: ADR 0206 (decision 8); ADR 0241 (decision 2); ADR 0237 (the BFF behind the gateway); ADR 0437
 *                     (CSRF); RFC 6749; RFC 7636; RFC 6265bis (`__Host-`); OpenID Connect Core, Discovery and
 *                     RP-Initiated Logout; launch lessons 2026-10-24 section 5 (server-side sign-out); STA-1566;
 *                     STA-3966 (failed sign-ins observable); ADR 0212 (audit); STA-3978 (revocable sessions,
 *                     rotating cookie key); RFC 5869 (HKDF).
 */
import { AuditTrail } from "@stackra/actions/contracts";
import { Service } from "@stackra/container";
import type { AnyClass, Container } from "@stackra/container";
import { ActorKind, ApiArea, Duration, Logger, Metrics } from "@stackra/contracts";
import { createTransport, timeout } from "@stackra/transport";
import { url } from "@stackra/validation";
import { z } from "zod";
import type { ZodType } from "zod";

import type { BffConfig } from "#config/bff.config";
import type { IdentityConfig } from "#config/identity.config";
import type { IdpAdmin, SessionUser } from "#contracts/index";
import { RETRYABLE_SIGN_IN_FAILURES } from "#core/constants/retryable-sign-in-failures.constant";
import { SESSION_USER_SCHEMA } from "#core/constants/session-user-schema.constant";
import { SIGN_IN_FAILED } from "#core/constants/sign-in-failed.constant";
import { SIGN_IN_FAILED_AUDIT_KEY } from "#core/constants/sign-in-failed-audit-key.constant";
import { SIGN_IN_FAILED_METRIC } from "#core/constants/sign-in-failed-metric.constant";
import { SignInFailureReason } from "#core/enums/sign-in-failure-reason.enum";
import { base64UrlOf } from "#core/functions/base64-url-of.function";
import { codeChallengeOf } from "#core/functions/code-challenge-of.function";
import { isOriginAllowed } from "#core/functions/is-origin-allowed.function";
import { jwtClaimsOf } from "#core/functions/jwt-claims-of.function";
import { randomToken } from "#core/functions/random-token.function";
import { sessionUserOf } from "#core/functions/session-user-of.function";
import type { BffFlow } from "#node/types/bff-flow.type";
import type { BffLoginAdmission } from "#node/types/bff-login-admission.type";
import type { BffSession } from "#node/types/bff-session.type";

/** The discovery fields the BFF uses. */
const DISCOVERY = z.object({
  issuer: z.string(),
  authorization_endpoint: url(),
  token_endpoint: url(),
  end_session_endpoint: url().optional(),
});

/** A successful code exchange; the ID token is required here. */
const TOKENS = z.object({ id_token: z.string().min(1) });

/** The sign-in attempt the sign-in cookie seals. */
const FLOW = z.object({
  state: z.string().min(1),
  nonce: z.string().min(1),
  verifier: z.string().min(1),
  returnTo: z.string().min(1),
  /** The native app's PKCE S256 challenge, set only by `NativeBffService` (STA-3684). */
  challenge: z.string().min(1).optional(),
  exp: z.number(),
});

/** The session the session cookie seals; `iat` (when it was sealed, epoch milliseconds) bounds its claims' age. */
const SESSION = z.object({
  user: SESSION_USER_SCHEMA,
  sid: z.string().min(1),
  iat: z.number(),
  exp: z.number(),
});

/** HKDF's salt for the cookie sealing key: fixed, so one secret always derives the same key (RFC 5869). */
const COOKIE_KEY_SALT = new TextEncoder().encode("stackra.identity.bff.cookie");

/** HKDF's info for the cookie sealing key: the derivation's version, so a later scheme derives a distinct key. */
const COOKIE_KEY_INFO = new TextEncoder().encode("aes-256-gcm v1");

/** The most provider sessions one process remembers as live; past it, lapsed entries are dropped first. */
const LIVE_SESSIONS_CAP = 10_000;

/** The sign-in request parameters a login link may pass on to the provider. */
const PASSED_ON = ["acr_values", "max_age", "prompt"] as const;

/** The provider's endpoints. */
type Endpoints = z.output<typeof DISCOVERY>;

/** The actor id of a failed sign-in's audit entry: no one is signed in yet. */
const SIGN_IN_ACTOR_ID = "anon_sign_in";

/** The log fields of one failed sign-in beside its reason: an HTTP status or an error's class name, never a value. */
type FailureDetail = { readonly status?: number; readonly error?: string };

/** The class name of a thrown value, for the log; never its message, which may quote a request. */
function errorNameOf(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

/** Every answer is per user and never cached (http-conventions rule 22). */
const NO_STORE = { "cache-control": "private, no-store" };

/** The value of cookie `name` in a `Cookie` header, or `undefined`. */
function cookieValue(header: string, name: string): string | undefined {
  for (const pair of header.split(";")) {
    const at = pair.indexOf("=");
    if (at > 0 && pair.slice(0, at).trim() === name) return pair.slice(at + 1).trim();
  }
  return undefined;
}

/** The bytes of a base64url text. */
function bytesOf(text: string): Uint8Array {
  return Uint8Array.from(
    atob(text.replaceAll("-", "+").replaceAll("_", "/")),
    // oxlint-disable-next-line unicorn/prefer-code-point -- a binary string: every character is one byte
    (char) => char.charCodeAt(0),
  );
}

/** The AES-GCM key HKDF derives from `secret` under the fixed salt and info. */
async function sealingKeyOf(secret: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    "HKDF",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: COOKIE_KEY_SALT, info: COOKIE_KEY_INFO },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * The BFF sign-in routes.
 *
 * @example
 * export class AuthController extends Controller({ path: "/api/auth/*" }) {
 *   constructor(private readonly bff: BffService) { super(); }
 *   handle(request: Request): Promise<Response> { return this.bff.handle(request); }
 * }
 */
export class BffService extends Service {
  /** The issuer, the client id, the scopes, the mount and the CSRF header. */
  protected readonly identity: IdentityConfig;

  /** The secret, the cookie key and name, the URLs and the lifetimes. */
  protected readonly config: BffConfig;

  /** Ends the provider session on sign-out. */
  protected readonly idp: IdpAdmin;

  /** Where the optional `Logger`, `Metrics` and `AuditTrail` of a failed sign-in are read from, when bound. */
  private readonly container: Container | undefined;

  /** The transport every provider request goes through. */
  private readonly send = createTransport({ middleware: [timeout(Duration.seconds(30))] });

  /** The discovered endpoints, read once. */
  private discovered: Promise<Endpoints> | undefined;

  /** The cookie keys, current first then the one a rotation retired, derived once. */
  private sealing: Promise<readonly CryptoKey[]> | undefined;

  /** Provider session ids known live, each until when (epoch milliseconds) it is trusted without asking again. */
  private readonly live = new Map<string, number>();

  /**
   * @param identity - the issuer, the client id, the scopes, the BFF mount and the CSRF header.
   * @param config - the BFF's secret, cookie key and name, URLs and lifetimes.
   * @param idp - ends the provider session on sign-out.
   * @param container - the container a failed sign-in's `Logger`, `Metrics` and `AuditTrail` are read from, each only
   *   when bound (STA-3966); without it a failure is answered the same and recorded nowhere.
   */
  constructor(identity: IdentityConfig, config: BffConfig, idp: IdpAdmin, container?: Container) {
    super();
    this.identity = identity;
    this.config = config;
    this.idp = idp;
    this.container = container;
  }

  /** Answers one request under the BFF mount: `login`, `callback`, `session` or `logout`. */
  async handle(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const route = pathname.slice(pathname.lastIndexOf("/") + 1);
    const method = request.method.toUpperCase();
    if (route === "logout") return method === "POST" ? this.logout(request) : this.status(405);
    if (method !== "GET") return this.status(405);
    if (route === "login") return this.login(request);
    if (route === "callback") return this.callback(request);
    if (route === "session") return this.session(request);
    return this.status(404);
  }

  /**
   * Sends the browser to the provider's sign-in with a fresh state, nonce and PKCE verifier.
   *
   * @throws TypeError when the issuer, client id, redirect URI, return origins or cookie key are not set.
   */
  async login(request: Request): Promise<Response> {
    const query = new URL(request.url).searchParams;
    const admission = this.admitLogin(query);
    if (admission === "refused") return this.status(400);
    const returnTo = admission.returnTo ?? this.returnUrl(query.get("returnTo") ?? "/");
    if (returnTo === undefined) return this.status(400);
    const endpoints = await this.endpoints();
    const flow = {
      state: randomToken(),
      nonce: randomToken(),
      verifier: randomToken(),
      returnTo,
      ...(admission.challenge === undefined ? {} : { challenge: admission.challenge }),
    };
    const extra = (query.get("scope") ?? "").split(" ").filter((scope) => scope !== "");
    const authorize = new URL(endpoints.authorization_endpoint);
    authorize.search = new URLSearchParams({
      response_type: "code",
      client_id: this.clientId(),
      redirect_uri: this.redirectUri(),
      scope: [...new Set([...this.identity.scopes, ...extra])].join(" "),
      state: flow.state,
      nonce: flow.nonce,
      code_challenge: await codeChallengeOf(flow.verifier),
      code_challenge_method: "S256",
    }).toString();
    for (const name of PASSED_ON) {
      const value = query.get(name);
      if (value !== null) authorize.searchParams.set(name, value);
    }
    const minutes = this.config.flowMinutes;
    return this.redirect(authorize.toString(), [
      await this.seal(this.flowCookie(), flow, minutes * 60),
    ]);
  }

  /**
   * Completes the sign-in: checks the callback and the ID token, sets the session cookie and returns to the app. A
   * failure goes back with `sign_in_error=1` (plus `sign_in_retry=1` when it is retryable) and is recorded with its
   * `SignInFailureReason`.
   */
  async callback(request: Request): Promise<Response> {
    const flow = await this.open(request, this.flowCookie(), FLOW);
    const clearFlow = this.clear(this.flowCookie());
    const fallback = this.returnUrl("/");
    const failed = async (
      reason: SignInFailureReason,
      detail: FailureDetail = {},
    ): Promise<Response> => {
      const retryable = RETRYABLE_SIGN_IN_FAILURES.has(reason);
      // Recording never changes the answer, and never runs twice: it cannot throw into the catch below.
      await this.signInFailed(reason, retryable, detail).catch(() => undefined);
      const back = new URL(flow?.returnTo ?? fallback ?? "/", this.config.returnOrigins[0]);
      back.searchParams.set("sign_in_error", "1");
      if (retryable) back.searchParams.set("sign_in_retry", "1");
      return this.redirect(back.toString(), [clearFlow]);
    };
    const answer = new URL(request.url).searchParams;
    const code = answer.get("code");
    // The state first: an answer that does not carry this browser's state is not trusted, error or not.
    if (flow === undefined) return failed(SignInFailureReason.FlowMissing);
    if (answer.get("state") !== flow.state) return failed(SignInFailureReason.StateMismatch);
    if (answer.has("error")) return failed(SignInFailureReason.ProviderDenied);
    if (code === null) return failed(SignInFailureReason.CodeMissing);
    const clientId = this.clientId();
    const redirectUri = this.redirectUri();
    // What a throw means depends on how far the callback got: the provider, its token, or the handover.
    let stage: SignInFailureReason = SignInFailureReason.ProviderUnavailable;
    try {
      const endpoints = await this.endpoints();
      const response = await this.send(
        new Request(endpoints.token_endpoint, {
          method: "POST",
          headers: this.tokenHeaders(),
          body: new URLSearchParams({
            grant_type: "authorization_code",
            code,
            redirect_uri: redirectUri,
            code_verifier: flow.verifier,
            client_id: clientId,
          }),
        }),
      );
      // A server error or a throttle is an outage; any other refusal (a replay is `invalid_grant`) is the code's.
      if (!response.ok)
        return await failed(
          response.status >= 500 || response.status === 429
            ? SignInFailureReason.ProviderUnavailable
            : SignInFailureReason.CodeRefused,
          { status: response.status },
        );
      // An answer without an ID token is a refused code.
      const tokens = TOKENS.safeParse(await response.json().catch(() => undefined));
      if (!tokens.success) return await failed(SignInFailureReason.CodeRefused);
      stage = SignInFailureReason.TokenUnreadable;
      const claims = jwtClaimsOf(tokens.data.id_token);
      const invalid = this.claimsFailureOf(claims, endpoints.issuer, clientId, flow.nonce);
      if (invalid !== undefined) return await failed(invalid);
      const { sid } = claims;
      // The provider session id is what sign-out ends; a token without one cannot be signed out server-side.
      if (typeof sid !== "string" || sid === "")
        return await failed(SignInFailureReason.SessionIdMissing);
      // A surface refuses a token it does not take (the console: no external provider) before any session exists.
      if (!this.admitClaims(claims)) return await failed(SignInFailureReason.SurfaceRefused);
      const user = sessionUserOf(claims, this.identity);
      stage = SignInFailureReason.CompletionFailed;
      return await this.completed(flow, { user, sid }, clearFlow);
    } catch (error) {
      // An outage before the token, an unreadable token or claims, or a failed handover: classified by the stage.
      return failed(stage, { error: errorNameOf(error) });
    }
  }

  /**
   * The session the request's cookie carries: its user and provider session id, or `undefined` when the cookie is
   * missing, forged or expired. A host's raw endpoint turns it into the call's `Actor`.
   *
   * @throws TypeError when the cookie key is not set.
   */
  async sessionOf(
    request: Request,
  ): Promise<{ readonly user: SessionUser; readonly sid: string } | undefined> {
    const session = await this.open(request, this.config.cookieName, SESSION);
    if (session === undefined) return undefined;
    // sealed claims older than the window are not trusted: the app signs in again and re-reads them (STA-3978)
    if (Date.now() - session.iat > this.config.claimsMinutes * 60_000) return undefined;
    // a provider session ended anywhere (sign-out, end_user, an administrator) ends this cookie too
    if (!(await this.providerLive(session.sid))) return undefined;
    return { user: session.user, sid: session.sid };
  }

  /** The signed-in user, or 401 when the cookie is missing, unreadable or expired. */
  async session(request: Request): Promise<Response> {
    const session = await this.sessionOf(request);
    if (session === undefined) return this.status(401);
    return Response.json({ user: session.user }, { headers: NO_STORE });
  }

  /**
   * Ends the session at the provider, clears the cookie and answers where the browser goes next.
   *
   * @throws IdpAdminUnavailableError when the provider cannot end the session; the cookie is kept.
   */
  async logout(request: Request): Promise<Response> {
    if ((request.headers.get(this.identity.csrfHeader) ?? "") === "") return this.status(403);
    const clearSession = this.clear(this.config.cookieName);
    const session = await this.sessionOf(request);
    if (session === undefined) return this.status(401, [clearSession]);
    await this.idp.endSession(session.sid);
    // this process stops trusting it at once; others within `sessionCheckSeconds`
    this.live.delete(session.sid);
    const after =
      this.config.postLogoutUri === "" ? this.returnUrl("/") : this.config.postLogoutUri;
    const endpoints = await this.endpoints().catch(() => undefined);
    let redirectTo = after ?? "/";
    if (endpoints?.end_session_endpoint !== undefined) {
      const end = new URL(endpoints.end_session_endpoint);
      end.searchParams.set("client_id", this.clientId());
      end.searchParams.set("post_logout_redirect_uri", redirectTo);
      redirectTo = end.toString();
    }
    const headers = new Headers(NO_STORE);
    headers.append("set-cookie", clearSession);
    return Response.json({ redirectTo }, { headers });
  }

  /**
   * Admits or refuses a sign-in start from its query; the base admits every start and binds nothing. A subclass
   * refuses what its surface never offers, or binds a native PKCE challenge and fixes the return URL.
   */
  protected admitLogin(_query: URLSearchParams): BffLoginAdmission {
    return {};
  }

  /** Whether a verified ID token's claims are taken on this surface; the base takes every verified token. */
  protected admitClaims(_claims: Readonly<Record<string, unknown>>): boolean {
    return true;
  }

  /** Hands a verified session over: the base seals it into the session cookie and returns to the app. */
  protected async completed(
    flow: BffFlow,
    session: BffSession,
    clearFlow: string,
  ): Promise<Response> {
    return this.redirect(flow.returnTo, [clearFlow, await this.sealSession(session)]);
  }

  /** The `Set-Cookie` value of the sealed session cookie holding `session`. */
  protected sealSession(session: BffSession): Promise<string> {
    return this.seal(this.config.cookieName, session, this.config.sessionMinutes * 60);
  }

  /** A 302 to `location` that sets `cookies`. */
  protected redirect(location: string, cookies: readonly string[]): Response {
    const headers = new Headers({ ...NO_STORE, location });
    for (const cookie of cookies) headers.append("set-cookie", cookie);
    return new Response(null, { status: 302, headers });
  }

  /** An empty answer with `status` that sets `cookies`. */
  protected status(status: number, cookies: readonly string[] = []): Response {
    const headers = new Headers(NO_STORE);
    for (const cookie of cookies) headers.append("set-cookie", cookie);
    return new Response(null, { status, headers });
  }

  /**
   * Why ID token `claims` are refused, or `undefined` when the issuer, audience, expiry and nonce are all as expected
   * (OpenID Connect Core 3.1.3.7).
   */
  private claimsFailureOf(
    claims: Readonly<Record<string, unknown>>,
    issuer: string,
    clientId: string,
    nonce: string,
  ): SignInFailureReason | undefined {
    const audiences: unknown[] = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== issuer) return SignInFailureReason.IssuerMismatch;
    if (!audiences.includes(clientId)) return SignInFailureReason.AudienceMismatch;
    if (typeof claims.exp !== "number" || claims.exp * 1000 <= Date.now())
      return SignInFailureReason.Expired;
    if (claims.nonce !== nonce) return SignInFailureReason.NonceMismatch;
    return undefined;
  }

  /**
   * Whether the provider session `sid` is live: trusted from this process's memory for
   * `BffConfig.sessionCheckSeconds`, else asked of `IdpAdmin.sessionActive`; an ended one is forgotten at once.
   *
   * @throws IdpAdminUnavailableError when the provider cannot answer (an outage, never a live session).
   */
  private async providerLive(sid: string): Promise<boolean> {
    const now = Date.now();
    if ((this.live.get(sid) ?? 0) > now) return true;
    this.live.delete(sid);
    if (!(await this.idp.sessionActive(sid))) return false;
    const seconds = this.config.sessionCheckSeconds;
    if (seconds > 0) {
      if (this.live.size >= LIVE_SESSIONS_CAP)
        for (const [held, until] of this.live) if (until <= now) this.live.delete(held);
      // still full of live entries: forget the oldest, which costs only one more provider read
      if (this.live.size >= LIVE_SESSIONS_CAP)
        this.live.delete(this.live.keys().next().value ?? "");
      this.live.set(sid, now + seconds * 1000);
    }
    return true;
  }

  /**
   * Records one failed sign-in through each bound port: the audit entry, the warn log and the counter. The reason, the
   * retry flag and `detail` (a status or an error class name) are all it writes; a failing audit store is logged at
   * error level and never changes the answer.
   */
  private async signInFailed(
    reason: SignInFailureReason,
    retryable: boolean,
    detail: FailureDetail,
  ): Promise<void> {
    const logger = this.bound(Logger);
    logger?.warn(SIGN_IN_FAILED, { reason, retryable, ...detail });
    this.bound(Metrics)?.counter(SIGN_IN_FAILED_METRIC, 1, { reason });
    const audit = this.bound(AuditTrail);
    if (audit === undefined) return;
    try {
      await audit.record({
        call: {
          callId: `sign_in_${randomToken()}`,
          type: BffService,
          kind: "action",
          key: SIGN_IN_FAILED_AUDIT_KEY,
          actor: { kind: ActorKind.Anonymous, id: SIGN_IN_ACTOR_ID },
          area: ApiArea.Public,
        },
        at: new Date(),
        outcome: "refused",
        code: `sign_in_${reason}`,
        fields: { reason, retryable },
      });
    } catch (error) {
      logger?.error(SIGN_IN_FAILED, { reason, audit: "failed", error: errorNameOf(error) });
    }
  }

  /** The bound instance of `port` in the injected container, or `undefined` when there is none. */
  private bound<T extends object>(port: AnyClass<T>): T | undefined {
    const container = this.container;
    if (container === undefined) return undefined;
    try {
      return container.has(port) ? container.get(port) : undefined;
    } catch {
      return undefined;
    }
  }

  /** `returnTo` as an absolute URL on an allowed origin, or `undefined` when it points anywhere else. */
  private returnUrl(returnTo: string): string | undefined {
    const [home] = this.config.returnOrigins;
    if (home === undefined)
      throw new TypeError("BffConfig.returnOrigins is not set: a sign-in returns to an app origin");
    let target: URL;
    try {
      target = new URL(returnTo, home);
    } catch {
      return undefined;
    }
    return isOriginAllowed(target.origin, this.config.returnOrigins)
      ? target.toString()
      : undefined;
  }

  /** The `Set-Cookie` value of `name` holding `value`, or clearing it when `maxAge` is 0. */
  private cookie(name: string, value: string, maxAge: number): string {
    return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
  }

  /** The `Set-Cookie` value that clears `name`. */
  private clear(name: string): string {
    return this.cookie(name, "", 0);
  }

  /** The `Set-Cookie` value of `name` holding `value` sealed, lasting `maxAge` seconds. */
  private async seal(name: string, value: object, maxAge: number): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const now = Date.now();
    const plain = new TextEncoder().encode(
      JSON.stringify({ ...value, iat: now, exp: now + maxAge * 1000 }),
    );
    // always under the current key; the previous one only opens what it sealed before a rotation
    const [current] = await this.keys();
    if (current === undefined) throw new TypeError("BffConfig.cookieKey derived no key");
    const sealed = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(name) },
        current,
        plain,
      ),
    );
    const bytes = new Uint8Array(iv.length + sealed.length);
    bytes.set(iv);
    bytes.set(sealed, iv.length);
    return this.cookie(name, base64UrlOf(bytes), maxAge);
  }

  /** The sealed cookie `name` of `request` read through `schema`, or `undefined` when absent, forged or expired. */
  private async open<T extends { readonly exp: number }>(
    request: Request,
    name: string,
    schema: ZodType<T>,
  ): Promise<T | undefined> {
    const text = cookieValue(request.headers.get("cookie") ?? "", name);
    if (text === undefined || text === "") return undefined;
    let bytes: Uint8Array;
    try {
      bytes = bytesOf(text);
    } catch {
      return undefined;
    }
    // the current key first, then the one a rotation retired; a cookie neither opens is forged or too old
    for (const key of await this.keys()) {
      try {
        const plain = await crypto.subtle.decrypt(
          {
            name: "AES-GCM",
            iv: bytes.slice(0, 12),
            additionalData: new TextEncoder().encode(name),
          },
          key,
          bytes.slice(12),
        );
        const parsed = schema.safeParse(JSON.parse(new TextDecoder().decode(plain)));
        return parsed.success && parsed.data.exp > Date.now() ? parsed.data : undefined;
      } catch {
        // not sealed under this key: try the next one
      }
    }
    return undefined;
  }

  /**
   * The AES-GCM keys, current first: each HKDF-SHA-256 of its secret (`BffConfig.cookieKey`, then
   * `BffConfig.previousCookieKey` when a rotation is under way), under a fixed salt and a versioned info (RFC 5869).
   *
   * @throws TypeError when the cookie key, or a previous key that is set, is shorter than 32 characters.
   */
  private keys(): Promise<readonly CryptoKey[]> {
    const { cookieKey, previousCookieKey } = this.config;
    if (cookieKey.length < 32)
      throw new TypeError(
        "BffConfig.cookieKey is not set: IDENTITY_BFF_COOKIE_KEY seals the cookies",
      );
    if (previousCookieKey !== "" && previousCookieKey.length < 32)
      throw new TypeError(
        "BffConfig.previousCookieKey is shorter than 32 characters: IDENTITY_BFF_COOKIE_KEY_PREVIOUS holds a retired key",
      );
    const secrets = previousCookieKey === "" ? [cookieKey] : [cookieKey, previousCookieKey];
    this.sealing ??= Promise.all(secrets.map((secret) => sealingKeyOf(secret)));
    return this.sealing;
  }

  /** The token request headers: a confidential client authenticates with HTTP Basic (RFC 6749 section 2.3.1). */
  private tokenHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
    };
    if (this.config.clientSecret !== "") {
      const id = encodeURIComponent(this.clientId());
      headers.authorization = `Basic ${btoa(`${id}:${encodeURIComponent(this.config.clientSecret)}`)}`;
    }
    return headers;
  }

  /** The sign-in attempt's cookie name. */
  private flowCookie(): string {
    return `${this.config.cookieName}_flow`;
  }

  /**
   * The callback URL registered at the provider.
   *
   * @throws TypeError when `BffConfig.redirectUri` is not set.
   */
  private redirectUri(): string {
    if (this.config.redirectUri === "")
      throw new TypeError("BffConfig.redirectUri is not set: the provider returns there");
    return this.config.redirectUri;
  }

  /**
   * The client id.
   *
   * @throws TypeError when `IdentityConfig.clientId` is not set.
   */
  private clientId(): string {
    if (this.identity.clientId === "")
      throw new TypeError("IdentityConfig.clientId is not set: the BFF presents it");
    return this.identity.clientId;
  }

  /** The discovered endpoints; a failed discovery is tried again on the next call. */
  private endpoints(): Promise<Endpoints> {
    this.discovered ??= this.discover().catch((error: unknown) => {
      this.discovered = undefined;
      throw error;
    });
    return this.discovered;
  }

  /**
   * Reads the issuer's discovery document.
   *
   * @throws TypeError when `IdentityConfig.issuer` is not set.
   * @throws Error when the document cannot be read or names another issuer.
   */
  private async discover(): Promise<Endpoints> {
    const { issuer } = this.identity;
    if (issuer === "")
      throw new TypeError("IdentityConfig.issuer is not set: the BFF discovers its provider");
    const response = await this.send(
      new Request(`${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`, {
        headers: { accept: "application/json" },
      }),
    );
    const body: unknown = response.ok ? await response.json().catch(() => undefined) : undefined;
    const parsed = DISCOVERY.safeParse(body);
    if (!parsed.success || parsed.data.issuer !== issuer)
      throw new Error(`The issuer's discovery document is unreadable (status ${response.status})`);
    return parsed.data;
  }
}
