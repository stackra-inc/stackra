/**
 * Stackra file contract:
 * Purpose: `GooglePlayIntegrityVerifierDriver`, the `PlayIntegrityVerifier` over Google Play Integrity standard requests
 *          (STA-3682, lifted from tanel-hq/agentic #172): it signs in to Google as the owner's service account (an
 *          RS256 JWT-bearer assertion, RFC 7523, scope `playintegrity`), asks Play to decode the token
 *          (`v1/<package>:decodeIntegrityToken`), and passes the verdict only when the request hash is the payload's,
 *          the requesting package and the app's package are `GooglePlayIntegrityConfig.packageName`, Play recognises
 *          the app (unless turned off), the device meets device integrity, and the verdict is no older than
 *          `maxAgeSeconds`.
 * Boundary: `outboundFetch` and Web Crypto only, so it runs on Node and Workers alike. Each call to Google is bounded by
 *           `timeoutSeconds` through `outboundFetch` and sent once (a `POST` is never repeated). A standard token can be decoded only by
 *           Google (there is no local decryption key for standard requests), so a proof is `unverifiable` while the
 *           package or the key is not set, the key cannot be read, or Google does not answer in `timeoutSeconds`
 *           (a 429, a 5xx or a network failure); Google refusing the token (a 400) and every verdict that does not hold
 *           are `invalid`. Never throws. The access token is kept until a minute before it expires, and callers asking
 *           at once share one request. The key, the assertion, the access token and the integrity token are never
 *           logged or put in an error; this driver logs nothing (the service counts outcomes).
 * Runtime: isomorphic
 * Governing contract: STA-3682; Google Play Integrity API (standard requests, "Decrypt and verify the integrity
 *                     verdict"); RFC 7523; ADR 0173 (secrets are names); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Driver } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";

import type { GooglePlayIntegrityConfig } from "#config/google-play-integrity.config";
import { DeviceProofOutcome } from "#contracts/enums/device-proof-outcome.enum";
import { PlayIntegrityVerifier } from "#contracts/ports/play-integrity-verifier.port";
import { base64UrlOf } from "#core/functions/base64-url-of.function";

/** The OAuth grant type of a JWT-profile token request (RFC 7523). */
const JWT_BEARER = "urn:ietf:params:oauth:grant-type:jwt-bearer";

/** The OAuth scope of the Play Integrity API. */
const PLAY_INTEGRITY_SCOPE = "https://www.googleapis.com/auth/playintegrity";

/** Google's token endpoint, used when the key file names none. */
const GOOGLE_TOKEN_URI = "https://oauth2.googleapis.com/token";

/** The Play Integrity API's base. */
const PLAY_INTEGRITY_API = "https://playintegrity.googleapis.com/v1";

/** Seconds an access token is given up before it expires, so none is sent as it lapses. */
const RENEW_SKEW_SECONDS = 60;

/** Seconds a verdict may come from the future, for clock drift between Play and this server. */
const FUTURE_SKEW_SECONDS = 60;

/** The device verdict every passing token must carry. */
const MEETS_DEVICE_INTEGRITY = "MEETS_DEVICE_INTEGRITY";

/** The app verdict of an app installed from Play and unmodified. */
const PLAY_RECOGNIZED = "PLAY_RECOGNIZED";

/** The fields of a Google service account key file this driver reads. */
interface ServiceAccountKey {
  readonly clientEmail: string;
  readonly privateKey: string;
  readonly tokenUri: string;
}

/** An access token and when it stops being reused, in epoch milliseconds. */
interface HeldToken {
  readonly token: string;
  readonly renewAt: number;
}

/** The parts of Play's decoded verdict this driver reads (`tokenPayloadExternal`). */
interface IntegrityVerdict {
  readonly requestDetails?: {
    readonly requestPackageName?: unknown;
    readonly requestHash?: unknown;
    readonly timestampMillis?: unknown;
  };
  readonly appIntegrity?: {
    readonly appRecognitionVerdict?: unknown;
    readonly packageName?: unknown;
  };
  readonly deviceIntegrity?: { readonly deviceRecognitionVerdict?: unknown };
}

/** The base64url text of `text`'s UTF-8 bytes. */
function base64UrlOfText(text: string): string {
  return base64UrlOf(new TextEncoder().encode(text));
}

/** The DER bytes of a PEM private key, or `null` when it is not one. */
function pkcs8Of(pem: string): Uint8Array<ArrayBuffer> | null {
  // Drops the armour lines by shape, so this file holds no key-block marker for the pack-time secret scan to flag.
  const body = pem.replaceAll(/-----[A-Z ]+-----/g, "").replaceAll(/\s+/g, "");
  if (body === "" || !/^[A-Za-z0-9+/]+=*$/.test(body)) return null;
  try {
    const binary = atob(body);
    return Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
  } catch {
    return null;
  }
}

/** The key file in `json`, or `null` when it is not a readable service account key. */
function serviceAccountOf(json: string): ServiceAccountKey | null {
  try {
    const parsed = JSON.parse(json) as {
      client_email?: unknown;
      private_key?: unknown;
      token_uri?: unknown;
    };
    if (typeof parsed.client_email !== "string" || parsed.client_email === "") return null;
    if (typeof parsed.private_key !== "string" || parsed.private_key === "") return null;
    const tokenUri =
      typeof parsed.token_uri === "string" && parsed.token_uri.startsWith("https://")
        ? parsed.token_uri
        : GOOGLE_TOKEN_URI;
    return { clientEmail: parsed.client_email, privateKey: parsed.private_key, tokenUri };
  } catch {
    return null;
  }
}

/**
 * Google Play Integrity on the server, for standard requests.
 *
 * @example
 * const verifier = new GooglePlayIntegrityVerifierDriver(buildConfig(GooglePlayIntegrityConfig));
 * await verifier.verify(token, requestHash, new Date()); // "verified"
 */
export class GooglePlayIntegrityVerifierDriver extends Driver(PlayIntegrityVerifier) {
  /** The package, the service account key, the verdict's age, the app rule and the wait. */
  private readonly config: GooglePlayIntegrityConfig;

  /** The access token, while it is fresh. */
  private held: HeldToken | undefined;

  /** The token request already under way, which concurrent callers share. */
  private pending: Promise<string> | undefined;

  /**
   * @param config - the package, the service account key and the verdict rules.
   */
  constructor(config: GooglePlayIntegrityConfig) {
    super();
    this.config = config;
  }

  /** Implements `PlayIntegrityVerifier.verify`, documented there. Never throws. */
  async verify(token: string, requestHash: string, at: Date): Promise<DeviceProofOutcome> {
    const packageName = this.config.packageName;
    const account = serviceAccountOf(this.config.serviceAccount);
    if (packageName === "" || account === null) return DeviceProofOutcome.Unverifiable;
    if (token === "") return DeviceProofOutcome.Invalid;
    try {
      const verdict = await this.decode(packageName, token, account, at);
      return verdict === null ? DeviceProofOutcome.Invalid : this.judge(verdict, requestHash, at);
    } catch {
      // Google unreachable, slow or failing, or a key Web Crypto will not take: nothing is known about the device.
      return DeviceProofOutcome.Unverifiable;
    }
  }

  /** Whether `verdict` passes every rule: `verified`, or `invalid` naming nothing about which rule failed. */
  private judge(verdict: IntegrityVerdict, requestHash: string, at: Date): DeviceProofOutcome {
    const request = verdict.requestDetails;
    const packageName = this.config.packageName;
    const made =
      typeof request?.timestampMillis === "string" ? Number(request.timestampMillis) : Number.NaN;
    const age = (at.getTime() - made) / 1000;
    const device = verdict.deviceIntegrity?.deviceRecognitionVerdict;
    const holds =
      request?.requestHash === requestHash &&
      request.requestPackageName === packageName &&
      verdict.appIntegrity?.packageName === packageName &&
      (!this.config.requirePlayRecognized ||
        verdict.appIntegrity.appRecognitionVerdict === PLAY_RECOGNIZED) &&
      Array.isArray(device) &&
      device.includes(MEETS_DEVICE_INTEGRITY) &&
      Number.isFinite(age) &&
      age <= this.config.maxAgeSeconds &&
      age >= -FUTURE_SKEW_SECONDS;
    return holds ? DeviceProofOutcome.Verified : DeviceProofOutcome.Invalid;
  }

  /**
   * Play's decoded verdict for `token`, or `null` when Google refuses the token or answers no verdict.
   *
   * @throws Error when Google cannot be used now.
   */
  private async decode(
    packageName: string,
    token: string,
    account: ServiceAccountKey,
    at: Date,
  ): Promise<IntegrityVerdict | null> {
    const accessToken = await this.accessToken(account, at);
    const response = await this.post(
      `${PLAY_INTEGRITY_API}/${encodeURIComponent(packageName)}:decodeIntegrityToken`,
      {
        headers: {
          authorization: `Bearer ${accessToken}`,
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({ integrity_token: token }),
      },
    );
    if (response.status === 401 || response.status === 403) {
      // The access token or the account's grant is gone: the next call signs in again.
      this.held = undefined;
      throw new Error("decode refused the credential");
    }
    if (!response.ok) return null;
    const answer = (await response.json().catch(() => undefined)) as
      | { tokenPayloadExternal?: IntegrityVerdict }
      | undefined;
    return answer?.tokenPayloadExternal ?? null;
  }

  /** A fresh access token for the service account, shared by concurrent callers. */
  private accessToken(account: ServiceAccountKey, at: Date): Promise<string> {
    const held = this.held;
    if (held !== undefined && held.renewAt > at.getTime()) return Promise.resolve(held.token);
    this.pending ??= this.requestToken(account, at).finally(() => {
      this.pending = undefined;
    });
    return this.pending;
  }

  /**
   * Signs a JWT-bearer assertion for `account` and trades it for an access token, which is kept.
   *
   * @throws Error when the token endpoint cannot be used or answers no token.
   */
  private async requestToken(account: ServiceAccountKey, at: Date): Promise<string> {
    const issuedAt = Math.floor(at.getTime() / 1000);
    const assertion = await this.assertion(account, issuedAt);
    const response = await this.post(account.tokenUri, {
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        accept: "application/json",
      },
      body: new URLSearchParams({ grant_type: JWT_BEARER, assertion }).toString(),
    });
    if (!response.ok) throw new Error(`token endpoint answered ${response.status}`);
    const answer = (await response.json().catch(() => undefined)) as
      | { access_token?: unknown; expires_in?: unknown }
      | undefined;
    const token = answer?.access_token;
    const seconds = answer?.expires_in;
    if (typeof token !== "string" || token === "" || typeof seconds !== "number" || !(seconds > 0))
      throw new Error("token endpoint answered no token");
    this.held = {
      token,
      renewAt: at.getTime() + Math.max(0, seconds - RENEW_SKEW_SECONDS) * 1000,
    };
    return token;
  }

  /**
   * The RS256 assertion (`iss` the account, `scope` Play Integrity, `aud` the token endpoint, one hour).
   *
   * @throws Error when the private key cannot be read.
   */
  private async assertion(account: ServiceAccountKey, issuedAt: number): Promise<string> {
    const der = pkcs8Of(account.privateKey);
    if (der === null) throw new Error("the private key is not PEM");
    const key = await crypto.subtle.importKey(
      "pkcs8",
      der,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const header = base64UrlOfText(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claims = base64UrlOfText(
      JSON.stringify({
        iss: account.clientEmail,
        scope: PLAY_INTEGRITY_SCOPE,
        aud: account.tokenUri,
        iat: issuedAt,
        exp: issuedAt + 3600,
      }),
    );
    const signed = `${header}.${claims}`;
    const signature = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      key,
      new TextEncoder().encode(signed),
    );
    return `${signed}.${base64UrlOf(new Uint8Array(signature))}`;
  }

  /**
   * POSTs `init` to `url` within `timeoutSeconds`.
   *
   * @throws Error on a network failure, a timeout, a 429 or a 5xx.
   */
  private async post(
    url: string,
    init: { readonly headers: Record<string, string>; readonly body: string },
  ): Promise<Response> {
    let response: Response;
    try {
      response = await outboundFetch(url, {
        name: "identity.play_integrity",
        // The configured wait (`GooglePlayIntegrityConfig.timeoutSeconds`), never a second field.
        timeout: Duration.seconds(this.config.timeoutSeconds),
        method: "POST",
        headers: init.headers,
        body: init.body,
      });
    } catch {
      // A timeout or a network failure: nothing is known about the device, and nothing of the call is kept.
      throw new Error("Google not reached");
    }
    if (response.status === 429 || response.status >= 500)
      throw new Error(`Google answered ${response.status}`);
    return response;
  }
}
