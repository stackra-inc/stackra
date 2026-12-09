/**
 * Stackra file contract:
 * Purpose: `requestServiceToken`, one OAuth token request a `ServiceTokens` driver makes at its issuer's token endpoint
 *          (`<issuer>/oauth/v2/token`): it checks the issuer is set, asks the driver for its credential (the grant and
 *          its fields, and any client authentication header), POSTs the form with the audience's project scope, waits
 *          at most the timeout, and reads `access_token` and `expires_in` from the answer.
 * Boundary: over `outboundFetch`, so it runs on Node and on the Workers target alike; the `timeoutSeconds` the
 *           driver's `ServiceTokensConfig` holds bounds the call, which is sent once (a `POST` is never repeated). The form (an assertion or a
 *           client secret) and the token are never logged, never put in an error, its cause or an event. A 429, a 5xx,
 *           a timeout or a network failure is `ServiceTokenUnavailableError` (an outage, retryable); any other refusal,
 *           or an answer that is not a token, is `ServiceTokenRefusedError`. A cause names only the status or the
 *           failure's class name. No issuer throws an `Error` naming the setting before the credential is read.
 * Runtime: isomorphic
 * Governing contract: RFC 6749 (section 5: the token response); ADR 0209 (decision 3 and its 2026-11-07 amendment);
 *                     STA-2558; STA-3567; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";

import type { ServiceTokensConfig } from "#config/service-tokens.config";
import { ServiceTokenRefusedError } from "#core/errors/service-token-refused.error";
import { ServiceTokenUnavailableError } from "#core/errors/service-token-unavailable.error";
import type { IssuedServiceToken } from "#core/types/issued-service-token.type";

/** What a driver signs in with: the token request's own fields, and any client authentication header. */
interface ServiceTokenCredential {
  /** The grant and its fields (`grant_type`, and `assertion` for the JWT profile). */
  readonly fields: Readonly<Record<string, string>>;
  /** Extra headers, such as HTTP Basic client authentication. */
  readonly headers?: Readonly<Record<string, string>>;
}

/**
 * Asks the configured issuer for a token for `audience`, with the credential `credential` gives for that issuer.
 *
 * @param config - the issuer and the request timeout.
 * @param audience - the project id the token is for, already checked by `HeldServiceTokens`.
 * @param credential - the driver's credential for the issuer (its base URL, without a trailing slash).
 * @throws Error when the issuer is not set, or whatever `credential` throws (a missing or unreadable secret).
 * @throws ServiceTokenUnavailableError when the issuer cannot be reached or fails on its side.
 * @throws ServiceTokenRefusedError when the issuer refuses the request or answers no token.
 * @example
 * const { token, seconds } = await requestServiceToken(config, audience, () => ({ fields: { grant_type } }));
 */
export async function requestServiceToken(
  config: Pick<ServiceTokensConfig, "issuer" | "timeoutSeconds">,
  audience: string,
  credential: (issuer: string) => ServiceTokenCredential | Promise<ServiceTokenCredential>,
): Promise<IssuedServiceToken> {
  const issuer = config.issuer.replace(/\/+$/, "");
  if (issuer === "") throw new Error("ServiceTokensConfig.issuer is not set");
  const { fields, headers } = await credential(issuer);
  const form = new URLSearchParams({
    ...fields,
    scope: `openid urn:zitadel:iam:org:project:id:${audience}:aud`,
  });
  let response: Response;
  try {
    response = await outboundFetch(`${issuer}/oauth/v2/token`, {
      name: "identity.service_token",
      // The configured wait (`ServiceTokensConfig.timeoutSeconds`), never a second field.
      timeout: Duration.seconds(config.timeoutSeconds),
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: form,
    });
  } catch (error) {
    // Only the failure's name: a network error never carries the request body, but nothing else is passed on.
    const name = error instanceof Error ? error.name : "Error";
    throw ServiceTokenUnavailableError.create(
      {},
      { cause: new Error(`token endpoint not reached (${name})`) },
    );
  }
  const status = `token endpoint answered ${response.status}`;
  if (response.status === 429 || response.status >= 500)
    throw ServiceTokenUnavailableError.create({}, { cause: new Error(status) });
  if (!response.ok) throw ServiceTokenRefusedError.create({}, { cause: new Error(status) });
  const answer = (await response.json().catch(() => undefined)) as
    | { access_token?: unknown; expires_in?: unknown }
    | undefined;
  const token = answer?.access_token;
  const seconds = answer?.expires_in;
  if (typeof token !== "string" || token === "" || typeof seconds !== "number" || !(seconds > 0))
    throw ServiceTokenRefusedError.create({}, { cause: new Error(`${status} without a token`) });
  return { token, seconds };
}
