/**
 * Stackra file contract:
 * Purpose: `readSettings(env)`, the cache's settings checked from the Worker environment: the hashed tokens with their
 *          roles and namespaces (`TURBO_CACHE_TOKENS`), the migration token with its namespace and cutover, the largest
 *          artifact, the R2 key prefix, the TTL and the most hashes one query may ask about.
 * Boundary: pure; reads only the strings it is handed. `undefined` (the handler answers 503, fail closed) when no token
 *           is configured at all, when `TURBO_CACHE_TOKENS` is not a JSON array of well-formed, distinct entries, when
 *           the legacy token is set without a valid namespace and cutover, or when a number setting is missing or not
 *           a positive integer. Never guesses a default token, role or namespace (STA-3969).
 * Runtime: worker
 * Governing contract: ADR 0026 (amendment 2026-12-09: scoped tokens); configuration not code (the batch rules).
 */
import { NAMESPACE_PATTERN } from "#src/constants";
import type {
  TurboCacheEnv,
  TurboCacheLegacyToken,
  TurboCacheSettings,
  TurboCacheToken,
} from "#src/interfaces";

/** SHA-256 of the empty string: a table entry with it would let an empty bearer in, so it is refused. */
const EMPTY_SHA256 = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

/** A token label: lower-case letters, digits and `-`. */
const NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;

/** A SHA-256 in lower-case hex. */
const SHA256_PATTERN = /^[0-9a-f]{64}$/;

/** An ISO 8601 instant with an explicit zone (`Z` or an offset), so the cutover never depends on the runtime's zone. */
const INSTANT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

/** A positive integer written in decimal, or `undefined`. */
const positiveInteger = (value: string | undefined): number | undefined => {
  if (value === undefined || !/^[1-9]\d*$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
};

/** One checked `TURBO_CACHE_TOKENS` entry, or `undefined` when any field is missing, extra or malformed. */
const tokenOf = (value: unknown): TurboCacheToken | undefined => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const entry = value as Record<string, unknown>;
  const { name, sha256, role, namespace } = entry;
  if (Object.keys(entry).some((key) => !["name", "sha256", "role", "namespace"].includes(key)))
    return undefined;
  if (
    typeof name !== "string" ||
    !NAME_PATTERN.test(name) ||
    typeof sha256 !== "string" ||
    !SHA256_PATTERN.test(sha256) ||
    sha256 === EMPTY_SHA256 ||
    (role !== "read" && role !== "readwrite") ||
    typeof namespace !== "string" ||
    !NAMESPACE_PATTERN.test(namespace)
  )
    return undefined;
  return { name, sha256, role, namespace };
};

/** The checked token table; `[]` when the setting is absent or empty, `undefined` when it is invalid. */
const tokensOf = (value: string | undefined): readonly TurboCacheToken[] | undefined => {
  if (value === undefined || value.trim() === "") return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return undefined;
  }
  if (!Array.isArray(parsed)) return undefined;
  const tokens = parsed.map(tokenOf);
  if (tokens.some((token) => token === undefined)) return undefined;
  const checked = tokens as TurboCacheToken[];
  // Two entries with one hash would give one token two scopes; two with one name would blur the logs.
  if (new Set(checked.map((token) => token.sha256)).size !== checked.length) return undefined;
  if (new Set(checked.map((token) => token.name)).size !== checked.length) return undefined;
  return checked;
};

/**
 * The legacy token with its scope: `null` when the secret is unset or empty (no legacy token), `undefined` when it is
 * set without a valid namespace and cutover (fail closed).
 */
const legacyOf = (env: TurboCacheEnv): TurboCacheLegacyToken | null | undefined => {
  const token = env.TURBO_CACHE_TOKEN;
  if (token === undefined || token === "") return null;
  const namespace = env.TURBO_CACHE_LEGACY_NAMESPACE;
  const until = env.TURBO_CACHE_LEGACY_WRITES_UNTIL;
  if (namespace === undefined || !NAMESPACE_PATTERN.test(namespace)) return undefined;
  if (until === undefined || !INSTANT_PATTERN.test(until)) return undefined;
  const writesUntil = Date.parse(until);
  if (Number.isNaN(writesUntil)) return undefined;
  return { token, namespace, writesUntil };
};

/**
 * The checked settings, or `undefined` when any is missing or invalid.
 *
 * @example
 * const settings = readSettings(env);
 * if (settings === undefined) return new Response(null, { status: 503 });
 */
export function readSettings(env: TurboCacheEnv): TurboCacheSettings | undefined {
  const tokens = tokensOf(env.TURBO_CACHE_TOKENS);
  const legacy = legacyOf(env);
  const maxArtifactBytes = positiveInteger(env.TURBO_CACHE_MAX_ARTIFACT_BYTES);
  const ttlSeconds = positiveInteger(env.TURBO_CACHE_TTL_SECONDS);
  const maxQueryHashes = positiveInteger(env.TURBO_CACHE_MAX_QUERY_HASHES);
  const keyPrefix = env.TURBO_CACHE_KEY_PREFIX;
  if (
    tokens === undefined ||
    legacy === undefined ||
    (tokens.length === 0 && legacy === null) ||
    maxArtifactBytes === undefined ||
    ttlSeconds === undefined ||
    maxQueryHashes === undefined ||
    keyPrefix === undefined
  )
    return undefined;
  return {
    tokens,
    ...(legacy === null ? {} : { legacy }),
    maxArtifactBytes,
    keyPrefix,
    ttlSeconds,
    maxQueryHashes,
  };
}
