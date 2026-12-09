/**
 * Stackra file contract:
 * Purpose: `jwksKeySource`, an issuer's public keys by `kid`: the `jwks_uri` from the issuer's OIDC discovery document,
 *          the key set from there, held in memory for `seconds` and refetched once when a `kid` is unknown.
 * Boundary: `outboundFetch` only (no Node module), so the `oidc` `JsonWebKeys` driver and the edge Worker share it. It
 *           sits on the bearer-auth path, so a hanging issuer would block every authenticated request: each fetch is
 *           bounded by `options.timeout` (`BearerConfig.keysTimeout` from the driver, `OUTBOUND_DEFAULTS.authTimeout`
 *           when a caller passes none) and ends as `RequestTimedOutError` or `UpstreamUnreachableError`. The discovery
 *           document's `issuer` must equal the configured one (OpenID Connect Discovery 4.3). An unknown `kid`
 *           refetches at most once per `REFETCH_SECONDS`, so a stream of made-up `kid`s cannot hammer the issuer. A
 *           non-2xx answer (`requireOk`: `upstream_failed` or `upstream_refused`, carrying the host and status) or a
 *           malformed document throws, never naming a token.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (decision 8: tokens verified by JWKS); ADR 0260 (amendment 2026-12-09, STA-3923);
 *                     OpenID Connect Discovery 1.0; RFC 7517.
 */
import type { Duration } from "@stackra/contracts";
import { OUTBOUND_DEFAULTS, outboundFetch, requireOk } from "@stackra/transport";
import type { Transport } from "@stackra/transport";

import type { JsonWebKeys } from "#contracts/ports/json-web-keys.port";

/** The least time between two fetches an unknown `kid` may cause, in seconds. */
const REFETCH_SECONDS = 30;

/** One key of a key set. */
type KeyOfSet = JsonWebKey & { readonly kid?: string };

/** How `jwksKeySource` reaches the issuer. */
interface JwksKeySourceOptions {
  /** How long each fetch (discovery, key set) may wait for its answer; `OUTBOUND_DEFAULTS.authTimeout` when absent. */
  readonly timeout?: Duration;

  /** The terminal fetch `outboundFetch` sends through; the global one when absent. Tests pass a fake here. */
  readonly fetch?: Transport;
}

/**
 * The keys of `issuer`, cached for `seconds`.
 *
 * @param issuer - the issuer URL, exactly as tokens carry it in `iss`.
 * @param seconds - how long a fetched key set is trusted before it is fetched again.
 * @param options - the timeout of each fetch (the caller's configured value) and a terminal fetch for tests.
 * @throws RequestTimedOutError when the issuer does not answer within `options.timeout`.
 * @throws UpstreamUnreachableError when the issuer cannot be reached.
 * @throws UpstreamFailedError or UpstreamRefusedError when the issuer answers an error status.
 * @example
 * const keys = jwksKeySource("https://auth.figentra.com", 3600, { timeout: config.keysTimeout });
 * const jwk = await keys("kid-1");
 */
export function jwksKeySource(
  issuer: string,
  seconds: number,
  options: JwksKeySourceOptions = {},
): JsonWebKeys["find"] {
  const timeout = options.timeout ?? OUTBOUND_DEFAULTS.authTimeout;
  let keys: readonly KeyOfSet[] = [];
  let fetchedAt = Number.NEGATIVE_INFINITY;

  const json = async (url: string): Promise<Record<string, unknown>> => {
    const response = await requireOk(
      await outboundFetch(url, {
        name: "app.bearer.jwks",
        timeout,
        headers: { accept: "application/json" },
        // Only set when given, so the global fetch (read per call) stays the default terminal.
        ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
      }),
    );
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null)
      throw new Error(`${url} answered no JSON object`);
    return body as Record<string, unknown>;
  };

  const refresh = async (): Promise<void> => {
    const discovery = await json(`${issuer.replace(/\/$/, "")}/.well-known/openid-configuration`);
    if (discovery["issuer"] !== issuer || typeof discovery["jwks_uri"] !== "string")
      throw new Error(`${issuer} discovery names another issuer or no jwks_uri`);
    const set = await json(discovery["jwks_uri"]);
    if (!Array.isArray(set["keys"])) throw new Error(`${issuer} key set has no keys`);
    keys = set["keys"] as KeyOfSet[];
    fetchedAt = Date.now();
  };

  const find = (kid: string): JsonWebKey | null => keys.find((key) => key.kid === kid) ?? null;

  return async (kid) => {
    const age = (Date.now() - fetchedAt) / 1000;
    if (age >= seconds) await refresh();
    const known = find(kid);
    if (known !== null || (Date.now() - fetchedAt) / 1000 < REFETCH_SECONDS) return known;
    await refresh();
    return find(kid);
  };
}
