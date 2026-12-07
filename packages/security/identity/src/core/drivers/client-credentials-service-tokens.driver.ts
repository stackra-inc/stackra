/**
 * Stackra file contract:
 * Purpose: `ClientCredentialsServiceTokensDriver` (`client_credentials`), the fallback `ServiceTokens` driver: it signs
 *          in as this service's own ZITADEL service account with the OAuth client-credentials grant (RFC 6749 section
 *          4.4), reading the account's client id and secret (JSON: `clientId`, `clientSecret`) from the secret store by
 *          the name `ServiceTokensConfig.credentialsSecret` gives, and POSTs to the issuer's token endpoint
 *          (`<issuer>/oauth/v2/token`) with HTTP Basic client authentication and the scope
 *          `openid urn:zitadel:iam:org:project:id:<audience>:aud`. Each audience's token is kept until `skewSeconds`
 *          before it expires, and callers asking at once share one request.
 * Boundary: chosen by `ServiceTokensConfig.driver` (`zitadel`, the JWT profile, is the default and preferred: its key
 *           never goes on the wire). Use it where a key file cannot be held. A singleton, so one cache per process;
 *           `fetch` only, no Node-only module, so it runs on Node and on the Workers target. The secret and every token
 *           stay in this instance: never logged, never put in an error, its cause or an event. A missing or unreadable
 *           secret, or no issuer, throws an `Error` naming the setting, never a value. Outages and refusals are the same
 *           errors as the JWT-profile driver's. An audience must be a project id, so nothing can be added to the scope.
 *           The receiving side does not change: the token is the same service user's.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3 and its 2026-11-07 amendment, point 1); ADR 0173 (secrets are names); RFC
 *                     6749 (sections 2.3.1 and 4.4); STA-3567 (owner answer to wave 3 question 6: the fallback driver).
 */
import type { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import type { Clock } from "@stackra/contracts";

import type { ServiceTokensConfig } from "#config/service-tokens.config";
import { ServiceTokens } from "#contracts/index";
import { SERVICE_TOKEN_AUDIENCE } from "#core/constants/service-token-audience.constant";
import { requestServiceToken } from "#core/functions/request-service-token.function";
import type { IssuedServiceToken } from "#core/types/issued-service-token.type";
import { HeldServiceTokens } from "#core/values/held-service-tokens.value";

/** The fields of the client credentials secret this driver reads. */
interface Credentials {
  readonly clientId: string;
  readonly clientSecret: string;
}

/** A credential part, form-urlencoded as RFC 6749 section 2.3.1 asks before it is joined with `:`. */
const encode = (part: string): string => encodeURIComponent(part).replaceAll("%20", "+");

/**
 * The form-urlencoded value of a Basic credential part (RFC 6749 section 2.3.1), as base64 of UTF-8 bytes.
 *
 * @example
 * basic("svc-pay", "s3cret"); // "Basic c3ZjLXBheTpzM2NyZXQ="
 */
function basic(id: string, secret: string): string {
  const bytes = new TextEncoder().encode(`${encode(id)}:${encode(secret)}`);
  // Each byte becomes one character below 256, the binary string `btoa` encodes.
  return `Basic ${btoa(Array.from(bytes, (byte) => String.fromCodePoint(byte)).join(""))}`;
}

/**
 * This service's tokens from ZITADEL, by client credentials.
 *
 * @example
 * const token = await serviceTokens.for("312909075212468632"); // Pay's project id
 */
export class ClientCredentialsServiceTokensDriver extends Driver(ServiceTokens) {
  /** The issuer, the credentials' secret name, the skew and the timeout. */
  private readonly config: ServiceTokensConfig;

  /** Where the credentials are read, by name. */
  private readonly secrets: SecretStore;

  /** The tokens held per audience. */
  private readonly held: HeldServiceTokens;

  /**
   * @param config - the service token settings.
   * @param secrets - the secret store the credentials are read from.
   * @param clock - the clock expiry is measured against.
   */
  constructor(config: ServiceTokensConfig, secrets: SecretStore, clock: Clock) {
    super();
    this.config = config;
    this.secrets = secrets;
    this.held = new HeldServiceTokens(clock, config.skewSeconds);
  }

  /**
   * Implements `ServiceTokens.for`, documented there.
   *
   * @throws TypeError when `audience` is not a project id.
   * @throws ServiceTokenUnavailableError when the issuer cannot be reached or fails on its side.
   * @throws ServiceTokenRefusedError when the issuer refuses the credentials or answers no token.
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
    const { clientId, clientSecret } = this.credentials();
    const form = new URLSearchParams({
      grant_type: "client_credentials",
      scope: `openid urn:zitadel:iam:org:project:id:${audience}:aud`,
    });
    return requestServiceToken(issuer, form, {
      timeoutSeconds: this.config.timeoutSeconds,
      headers: { Authorization: basic(clientId, clientSecret) },
    });
  }

  /**
   * The client id and secret the secret store holds.
   *
   * @throws Error naming the secret, never its value, when it is missing or not a client credentials JSON.
   */
  private credentials(): Credentials {
    const name = this.config.credentialsSecret;
    const raw = this.secrets.get(name);
    if (raw === undefined || raw === "")
      throw new Error(`the service client credentials secret ${name} is not set`);
    let value: Partial<Credentials>;
    try {
      value = JSON.parse(raw) as Partial<Credentials>;
    } catch {
      // JSON.parse quotes the text it failed on, so its error is never passed on.
      throw new Error(`the service client credentials secret ${name} is not client credentials`);
    }
    const { clientId, clientSecret } = value;
    if (
      typeof clientId !== "string" ||
      clientId === "" ||
      typeof clientSecret !== "string" ||
      clientSecret === ""
    )
      throw new Error(`the service client credentials secret ${name} is not client credentials`);
    return { clientId, clientSecret };
  }
}
