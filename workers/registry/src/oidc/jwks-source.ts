/**
 * Stackra file contract:
 * Purpose: `jwksSource`: GitHub's key set, cached in KV for `seconds` and refetched when a `kid` is unknown, at most
 *          once per `refetchSeconds` (STA-3976 F5): a stream of tokens with made-up key ids used to cost one GitHub
 *          fetch and one KV write each.
 * Boundary: verification only; minting the publish token is `exchangeToken`'s. Throws `OidcError` with a reason that
 *           names no token value.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3 and 6).
 */
import type { KeySource } from "#src/interfaces/key-source.type";
import type { KvNamespace } from "#src/interfaces/kv-namespace.interface";
import { OidcError } from "#src/oidc/oidc-error";

/** The KV key of the cached key set. */
const JWKS_KEY = "oidc:github:jwks";
/** The KV key whose presence means "fetched recently": no refetch for an unknown kid until it expires. */
const REFETCH_KEY = "oidc:github:jwks:fetched";

/** The key of `kid` in a key set body, or null. */
const find = (body: string | null, kid: string): JsonWebKey | null => {
  if (body === null) return null;
  const { keys } = JSON.parse(body) as { keys: (JsonWebKey & { kid?: string })[] };
  return keys.find((key) => key.kid === kid) ?? null;
};

/**
 * GitHub's key set, cached in KV for `seconds` and refetched when a `kid` is unknown, at most once per
 * `refetchSeconds`.
 *
 * @param refetchSeconds - the fewest seconds between two fetches (at least 60, KV's shortest expiry).
 * @example
 * const keys = jwksSource(env.CACHE, fetch, "https://token.actions.githubusercontent.com", 3600, 60);
 */
export function jwksSource(
  cache: KvNamespace,
  fetcher: typeof fetch,
  issuer: string,
  seconds: number,
  refetchSeconds: number,
): KeySource {
  return async (kid) => {
    const body = await cache.get(JWKS_KEY);
    const cached = find(body, kid);
    if (cached !== null) return cached;
    // A key set is cached and was fetched recently: an unknown kid stays unknown until the period ends. GitHub
    // publishes a new key well before it signs with it, so a real rotation is picked up within one period.
    if (body !== null && (await cache.get(REFETCH_KEY)) !== null) return null;
    await cache.put(REFETCH_KEY, "1", { expirationTtl: refetchSeconds });
    const response = await fetcher(`${issuer}/.well-known/jwks`);
    if (!response.ok) throw new OidcError(`GitHub key set answered ${response.status}`);
    const fresh = await response.text();
    await cache.put(JWKS_KEY, fresh, { expirationTtl: seconds });
    return find(fresh, kid);
  };
}
