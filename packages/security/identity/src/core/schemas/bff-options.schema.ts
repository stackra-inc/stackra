/**
 * Stackra file contract:
 * Purpose: `BffOptions`, the shape of `BffConfig`: the BFF's confidential-client secret and cookie key, the session
 *          cookie's name, the callback URL, the return origins, the post-logout URL, the session and sign-in
 *          lifetimes, and the native app's verified link and one-time code lifetime (STA-3684).
 * Boundary: a shape class; it registers this package's own schema (`BFF_CONFIG_SCHEMA`) when the module loads. The
 *           issuer, client id and scopes are `IdentityConfig`'s; this holds what only the server knows. The secret
 *           and the key are the `IDENTITY_BFF_CLIENT_SECRET` and `IDENTITY_BFF_COOKIE_KEY` secrets, read from the
 *           secret store; runway's `config.bff` layer sets the rest per environment. Server only: never part of a
 *           browser build.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 26); ADR 0173 and ADR 0257; ADR 0206 (decision 8); STA-1566.
 */
import type { Url } from "@stackra/contracts";
import { Secret } from "@stackra/config";
import { Field, Int, registerSchemas, Schema } from "@stackra/validation";

import { BFF_CONFIG_SCHEMA } from "#core/constants/bff-config-schema.constant";

/**
 * The BFF settings.
 *
 * @example
 * export class BffConfig extends BaseBffConfig {
 *   override returnOrigins = ["https://console.acme.example"];
 * }
 */
export class BffOptions extends Schema {
  /** The confidential client's secret, sent with the code exchange; empty for a PKCE-only public client. */
  @Secret("IDENTITY_BFF_CLIENT_SECRET")
  clientSecret = "";

  /** The key the session and sign-in cookies are sealed with (AES-GCM); at least 32 characters. */
  @Secret("IDENTITY_BFF_COOKIE_KEY")
  cookieKey = "";

  /**
   * The cookie key a rotation retired (STA-3978): a cookie sealed under it still opens until it lapses, and every new
   * cookie is sealed under `cookieKey`. Empty when no rotation is under way. Rotate by moving the current key here and
   * setting a fresh `IDENTITY_BFF_COOKIE_KEY`; clear it after `sessionMinutes`.
   */
  @Secret("IDENTITY_BFF_COOKIE_KEY_PREVIOUS")
  previousCookieKey = "";

  /** The callback URL registered at the provider: `<API origin><IdentityConfig.bffEndpoint>/callback`. */
  // reason: a URL or the empty string, a union beyond `T | null`
  @Field(BFF_CONFIG_SCHEMA.shape.redirectUri)
  redirectUri: Url | "" = "";

  /** The app origins a sign-in may return to; the first is where an in-app path resolves. */
  // reason: an origin list whose first entry must be exact
  @Field(BFF_CONFIG_SCHEMA.shape.returnOrigins)
  returnOrigins: string[] = [];

  /** Where the provider sends the browser after sign-out; empty is the first return origin. */
  // reason: a URL or the empty string, a union beyond `T | null`
  @Field(BFF_CONFIG_SCHEMA.shape.postLogoutUri)
  postLogoutUri: Url | "" = "";

  /** Minutes a session cookie lasts; at most a day (STA-3978). */
  @Int({
    min: 5,
    max: 1440,
  })
  sessionMinutes = 480;

  /**
   * Minutes the claims sealed in a session (permissions, memberships, assurance) are trusted: older, the session
   * answers 401 and the app signs in again, silently while the provider session lives, so a revoked permission
   * lasts no longer than this in the cookie (STA-3978).
   */
  @Int({
    min: 5,
    max: 1440,
  })
  claimsMinutes = 60;

  /**
   * Seconds a session's provider session is trusted as live before `IdpAdmin.sessionActive` is asked again, per
   * process (STA-3978): a session ended at the provider (sign-out elsewhere, `identity.session.end_user`, an
   * administrator) stops counting within this. 0 asks on every read.
   */
  @Int({
    min: 0,
    max: 900,
  })
  sessionCheckSeconds = 60;

  /** Minutes a sign-in attempt may take before its state lapses. */
  @Int({
    min: 1,
    max: 60,
  })
  flowMinutes = 10;

  /**
   * The native app's verified link a native sign-in hands its one-time code to (STA-3684): an `https` Universal Link
   * (iOS) and App Link (Android) on a host the app's runway `identity.links` lists, so the edge serves
   * `apple-app-site-association` and `assetlinks.json` for it and no other app can claim the redirect. Empty turns the
   * native handoff off (`NativeBffService` refuses a native start). Never a custom scheme.
   */
  // reason: an https URL or the empty string, a union beyond `T | null`
  @Field(BFF_CONFIG_SCHEMA.shape.nativeCallbackUrl)
  nativeCallbackUrl: Url | "" = "";

  /** Seconds a native sign-in's one-time code lives before the app must have exchanged it. */
  @Int({
    min: 10,
    max: 300,
  })
  nativeCodeSeconds = 60;

  /** The session cookie's name; the sign-in attempt's cookie is this name plus `_flow`. */
  cookieName = "__Host-stackra_session";
}

registerSchemas([[BffOptions, BFF_CONFIG_SCHEMA]]);
