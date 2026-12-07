/**
 * Stackra file contract:
 * Purpose: `ZitadelServiceTokensDriver` (`zitadel`), the `ServiceTokens` driver that signs in as this service's own
 *          ZITADEL service account with the JWT profile (RFC 7523): it reads the account's key file (JSON: `keyId`, `key`,
 *          `userId`) from the secret store by the name `ServiceTokensConfig.keySecret` gives, signs a short RS256
 *          assertion with Web Crypto (`iss` and `sub` the service user, `aud` the issuer), and POSTs it to the issuer's
 *          token endpoint (`<issuer>/oauth/v2/token`, grant `urn:ietf:params:oauth:grant-type:jwt-bearer`) with the scope
 *          `openid urn:zitadel:iam:org:project:id:<audience>:aud`. Each audience's token is kept until `skewSeconds`
 *          before it expires, and callers asking at once share one request.
 * Boundary: a singleton, so one cache per process; nothing is written anywhere else. Web Crypto and `fetch` only, no
 *           Node-only module, so it runs on Node and on the Workers target (where the key file is a Worker secret the
 *           secret store reads); the private key never goes on the wire, only the signed assertion. The key file's key
 *           may be PKCS#1 (what ZITADEL issues) or PKCS#8. The key, the assertion and every token stay in this
 *           instance: never logged, never put in an error, its cause or an event. A missing or unreadable key, or no
 *           issuer, throws an `Error` naming the setting, never a value. A 429, a 5xx, a timeout or a network failure is
 *           `ServiceTokenUnavailableError` (an outage, retryable); any other refusal, or an answer that is not a token,
 *           is `ServiceTokenRefusedError`. An audience must be a project id, so nothing can be added to the scope. The
 *           service user's token type must be JWT in ZITADEL, as the receiver verifies by JWKS. Where a key cannot be
 *           held, `ClientCredentialsServiceTokensDriver` is the fallback (`ServiceTokensConfig.driver`).
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3 and its 2026-11-07 amendment, point 1); ADR 0173 (secrets are names); RFC
 *                     7523; STA-2558; STA-3567 (Web Crypto, owner answer to wave 3 question 6).
 */
import type { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import type { Clock } from "@stackra/contracts";
import { base64url } from "@stackra/support";

import type { ServiceTokensConfig } from "#config/service-tokens.config";
import { ServiceTokens } from "#contracts/index";
import { SERVICE_TOKEN_AUDIENCE } from "#core/constants/service-token-audience.constant";
import { pkcs8Of } from "#core/functions/pkcs8-of-pem.function";
import { requestServiceToken } from "#core/functions/request-service-token.function";
import type { IssuedServiceToken } from "#core/types/issued-service-token.type";
import { HeldServiceTokens } from "#core/values/held-service-tokens.value";

/** The OAuth grant type of a JWT-profile token request (RFC 7523). */
const JWT_BEARER = "urn:ietf:params:oauth:grant-type:jwt-bearer";

/** How long a signed assertion is valid, in seconds: only for the one request it is made for. */
const ASSERTION_SECONDS = 60;

/** RS256: RSASSA-PKCS1-v1_5 over SHA-256. */
const RS256 = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } as const;

/** The fields of a ZITADEL service account key file this driver reads. */
interface KeyFile {
  readonly keyId: string;
  readonly key: string;
  readonly userId: string;
}

/** Base64url of a text's UTF-8 bytes. */
const b64url = (value: string): string => base64url.encode(new TextEncoder().encode(value));

/**
 * This service's tokens from ZITADEL.
 *
 * @example
 * const token = await serviceTokens.for("312909075212468632"); // Pay's project id
 */
export class ZitadelServiceTokensDriver extends Driver(ServiceTokens) {
  /** The issuer, the key's secret name, the skew and the timeout. */
  private readonly config: ServiceTokensConfig;

  /** Where the key file is read, by name. */
  private readonly secrets: SecretStore;

  /** The time assertions are dated by. */
  private readonly clock: Clock;

  /** The tokens held per audience. */
  private readonly held: HeldServiceTokens;

  /**
   * @param config - the service token settings.
   * @param secrets - the secret store the key file is read from.
   * @param clock - the clock expiry is measured against.
   */
  constructor(config: ServiceTokensConfig, secrets: SecretStore, clock: Clock) {
    super();
    this.config = config;
    this.secrets = secrets;
    this.clock = clock;
    this.held = new HeldServiceTokens(clock, config.skewSeconds);
  }

  /**
   * Implements `ServiceTokens.for`, documented there.
   *
   * @throws TypeError when `audience` is not a project id.
   * @throws ServiceTokenUnavailableError when the issuer cannot be reached or fails on its side.
   * @throws ServiceTokenRefusedError when the issuer refuses the key or answers no token.
   */
  for(audience: string): Promise<string> {
    if (!SERVICE_TOKEN_AUDIENCE.test(audience))
      return Promise.reject(
        new TypeError(`a service token audience is a project id, got ${audience}`),
      );
    return this.held.for(audience, () => this.request(audience));
  }

  /** Asks the issuer for a token for `audience`. */
  private async request(audience: string): Promise<IssuedServiceToken> {
    const issuer = this.config.issuer.replace(/\/+$/, "");
    if (issuer === "") throw new Error("ServiceTokensConfig.issuer is not set");
    const form = new URLSearchParams({
      grant_type: JWT_BEARER,
      scope: `openid urn:zitadel:iam:org:project:id:${audience}:aud`,
      assertion: await this.assertion(issuer),
    });
    return requestServiceToken(issuer, form, { timeoutSeconds: this.config.timeoutSeconds });
  }

  /**
   * A signed JWT-profile assertion for `issuer` from the key file the secret store holds.
   *
   * @throws Error naming the secret, never its value, when it is missing, not a ZITADEL key file or holds no RSA key.
   */
  private async assertion(issuer: string): Promise<string> {
    const name = this.config.keySecret;
    const raw = this.secrets.get(name);
    if (raw === undefined || raw === "")
      throw new Error(`the service account key secret ${name} is not set`);
    let file: Partial<KeyFile>;
    try {
      file = JSON.parse(raw) as Partial<KeyFile>;
    } catch {
      // JSON.parse quotes the text it failed on, so its error is never passed on.
      throw new Error(`the service account key secret ${name} is not a ZITADEL key file`);
    }
    const { keyId, key, userId } = file;
    if (typeof keyId !== "string" || typeof key !== "string" || typeof userId !== "string")
      throw new Error(`the service account key secret ${name} is not a ZITADEL key file`);
    const now = Math.floor(this.clock.now().getTime() / 1000);
    const signing = `${b64url(JSON.stringify({ alg: "RS256", kid: keyId }))}.${b64url(
      JSON.stringify({
        iss: userId,
        sub: userId,
        aud: issuer,
        iat: now,
        exp: now + ASSERTION_SECONDS,
      }),
    )}`;
    const der = pkcs8Of(key);
    let signature: ArrayBuffer;
    try {
      if (der === undefined) throw new Error("not a PEM private key");
      const privateKey = await crypto.subtle.importKey("pkcs8", der, RS256, false, ["sign"]);
      signature = await crypto.subtle.sign(RS256, privateKey, new TextEncoder().encode(signing));
    } catch {
      // Web Crypto's error may describe the key; only the setting is named.
      throw new Error(`the service account key secret ${name} holds no usable RSA key`);
    }
    return `${signing}.${base64url.encode(signature)}`;
  }
}
