/**
 * Stackra file contract:
 * Purpose: `AuthOptions`, an Integration's `auth` option: a discriminated union over the seven `AuthType`s, each with
 *          the options that type needs, so an OAuth integration names its endpoints and scopes and an API key
 *          integration names its header, and an OAuth integration may set how long its token endpoint has to answer
 *          (`tokenTimeout`).
 * Boundary: a type only; the members are not exported (read one with `Extract<AuthOptions, { type: ... }>`). Every
 *           string that carries a credential is a `{field}` placeholder resolved on the Connection first, then on the
 *           Integration (ADR 0308 rule 4), never a value. The word scope means an OAuth scope only here (rule 5). An
 *           OAuth token goes in `authorization: Bearer <token>` unless `token` names another header or layout
 *           (`x-amz-access-token: <token>`, `access-token: <token>`), STA-793.
 * Runtime: isomorphic
 * Governing contract: ADR 0308 (rules 4 to 8); STA-793 (token placement); RFC 6749 (OAuth 2.0); RFC 7636 (PKCE); RFC 7519 (JWT); RFC 7523 (JWT
 *                     bearer grant); owner D10 2026-10-28 (stackra-223: `Duration` replaced `Interval`); ADR 0260
 *                     (amendment 2026-12-09, STA-3923: `tokenTimeout`).
 */
import type { Duration } from "@stackra/contracts";

import type { AuthType } from "#core/enums/auth-type.enum";

/** How a client presents its id and secret at a token endpoint: a Basic header (RFC 6749 2.3.1) or form fields. */
type ClientAuthentication = "basic" | "body";

/** When a token is renewed: `buffer` before its stated expiry, `Duration.seconds(60)` when left out. */
interface RefreshPolicy {
  /** How long before expiry the token is renewed. */
  readonly buffer?: Duration;
}

/** Where an OAuth access token is sent: `authorization` and `"Bearer {accessToken}"` when left out. */
interface TokenPlacement {
  /** The header, lowercase (`x-amz-access-token`). */
  readonly header?: string;
  /** The value written, with `{accessToken}` where the token goes (`"{accessToken}"`). */
  readonly format?: string;
}

/** Authorization code with PKCE; the connection holds the tokens and the managed client refreshes them on use. */
interface OAuth2CodeAuth {
  readonly type: typeof AuthType.OAuth2Code;
  /** The provider's authorization endpoint, where the console sends the user to grant access. */
  readonly authorizeUrl: string;
  /** The token endpoint: code exchange and refresh. */
  readonly tokenUrl: string;
  /** The revocation endpoint (RFC 7009); without one, disconnect only destroys the tokens. */
  readonly revokeUrl?: string;
  /** The client id, usually `"{clientId}"`. */
  readonly clientId: string;
  /** The client secret, usually `"{clientSecret}"`; a public client has none. */
  readonly clientSecret?: string;
  /** The OAuth scopes requested at consent; gen fingerprints them, and a change marks connections for re-consent. */
  readonly scopes: readonly string[];
  /** How the client authenticates at the token endpoint; `"basic"` when left out. */
  readonly clientAuthentication?: ClientAuthentication;
  /** When the access token is renewed. */
  readonly refresh?: RefreshPolicy;
  /**
   * How long the token endpoint (a code exchange, a refresh, a revoke) may take to answer, at most five minutes;
   * `OUTBOUND_DEFAULTS.authTimeout` (5 seconds) when left out, since a caller waits on it before its own call.
   */
  readonly tokenTimeout?: Duration;
  /** Where the access token is sent, for a provider that does not take a bearer header. */
  readonly token?: TokenPlacement;
}

/** Client credentials: the client trades its own id and secret for a short-lived token, cached until it expires. */
interface OAuth2ClientCredentialsAuth {
  readonly type: typeof AuthType.OAuth2ClientCredentials;
  /** The token endpoint. */
  readonly tokenUrl: string;
  /** The client id, usually `"{clientId}"`. */
  readonly clientId: string;
  /** The client secret, usually `"{clientSecret}"`. */
  readonly clientSecret: string;
  /** The OAuth scopes requested with each token. */
  readonly scopes?: readonly string[];
  /** How the client authenticates at the token endpoint; `"basic"` when left out. */
  readonly clientAuthentication?: ClientAuthentication;
  /** When the cached token is renewed. */
  readonly refresh?: RefreshPolicy;
  /**
   * How long the token endpoint may take to answer, at most five minutes; `OUTBOUND_DEFAULTS.authTimeout` (5 seconds)
   * when left out, since a caller waits on it before its own call.
   */
  readonly tokenTimeout?: Duration;
  /** Where the access token is sent, for a provider that does not take a bearer header. */
  readonly token?: TokenPlacement;
}

/**
 * Service-account JWT bearer (RFC 7523 section 2.1): the client signs an assertion with its private key and trades it
 * at the token endpoint for a short-lived access token, cached until it expires (Google service accounts).
 */
interface OAuth2JwtBearerAuth {
  readonly type: typeof AuthType.OAuth2JwtBearer;
  /** The token endpoint; also the assertion's `aud` unless `audience` says otherwise. */
  readonly tokenUrl: string;
  /** The signing algorithm of the assertion; `"RS256"` when left out. */
  readonly algorithm?: "RS256" | "ES256";
  /** The PKCS #8 PEM private key, usually `"{privateKey}"`. */
  readonly key: string;
  /** The `kid` header, usually `"{privateKeyId}"`. */
  readonly keyId?: string;
  /** The `iss` claim: the service account, usually `"{clientEmail}"`. */
  readonly issuer: string;
  /** The `sub` claim: the user the service account acts as, when it may act for one. */
  readonly subject?: string;
  /** The `aud` claim; the token endpoint when left out. */
  readonly audience?: string;
  /** The OAuth scopes the token is asked for, sent as the `scope` claim. */
  readonly scopes?: readonly string[];
  /** How long an assertion lives; `Duration.hours(1)` when left out (Google's longest). */
  readonly expiresIn?: Duration;
  /** When the cached token is renewed. */
  readonly refresh?: RefreshPolicy;
  /**
   * How long the token endpoint may take to answer, at most five minutes; `OUTBOUND_DEFAULTS.authTimeout` (5 seconds)
   * when left out, since a caller waits on it before its own call.
   */
  readonly tokenTimeout?: Duration;
  /** Where the access token is sent, for a provider that does not take a bearer header. */
  readonly token?: TokenPlacement;
}

/** A static key, in exactly one of a header or a query parameter. */
interface ApiKeyAuth {
  readonly type: typeof AuthType.ApiKey;
  /** The header that carries the key (`Authorization`). */
  readonly header?: string;
  /** The query parameter that carries the key, for a provider without a header. */
  readonly query?: string;
  /** The value written, with its placeholders; `"{apiKey}"` when left out (`"Bearer {apiKey}"`). */
  readonly format?: string;
}

/** HTTP Basic (RFC 7617). */
interface BasicAuth {
  readonly type: typeof AuthType.Basic;
  /** The user name, usually a placeholder (`"{accountSid}"`). */
  readonly username: string;
  /** The password, usually a placeholder (`"{authToken}"`); `""` for a provider whose key is the whole credential. */
  readonly password: string;
}

/** A JWT signed for each call and sent as a bearer token. */
interface JwtAuth {
  readonly type: typeof AuthType.Jwt;
  /** The signing algorithm: an HMAC secret, an RSA or a P-256 private key. */
  readonly algorithm: "HS256" | "RS256" | "ES256";
  /** The signing key, usually `"{privateKey}"`: the secret for HS256, a PKCS #8 PEM private key otherwise. */
  readonly key: string;
  /** The `kid` header. */
  readonly keyId?: string;
  /** The `iss` claim. */
  readonly issuer?: string;
  /** The `sub` claim. */
  readonly subject?: string;
  /** The `aud` claim. */
  readonly audience?: string;
  /** How long a token lives; `Duration.minutes(5)` when left out. */
  readonly expiresIn?: Duration;
  /** The header the token is sent in, as `Bearer <jwt>`; `Authorization` when left out. */
  readonly header?: string;
}

/** No credentials. */
interface NoAuth {
  readonly type: typeof AuthType.None;
}

/**
 * The `auth` option of an Integration.
 *
 * @example
 * const auth: AuthOptions = { type: AuthType.ApiKey, header: "Authorization", format: "Bearer {apiKey}" };
 */
export type AuthOptions =
  | OAuth2CodeAuth
  | OAuth2ClientCredentialsAuth
  | OAuth2JwtBearerAuth
  | ApiKeyAuth
  | BasicAuth
  | JwtAuth
  | NoAuth;
