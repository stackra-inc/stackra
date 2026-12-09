/**
 * Stackra file contract:
 * Purpose: the Worker's environment: the R2 binding, the token settings and the four limits, all as strings the way
 *          wrangler hands `vars` and secrets in, and the version metadata binding.
 * Boundary: types only; read-settings.ts turns the strings into `TurboCacheSettings`.
 * Runtime: worker
 * Governing contract: ADR 0026 (decisions 1 and 2, amendment 2026-12-09: scoped tokens); ADR 0009 (secrets).
 */
import type { TurboCacheBucket } from "./turbo-cache-bucket.interface";

/** What wrangler.jsonc binds and the deploy sets. */
export interface TurboCacheEnv {
  /** The R2 bucket (`r2_buckets[].binding`). */
  readonly BUCKET: TurboCacheBucket;
  /**
   * JSON array of `{ name, sha256, role, namespace }` (`TurboCacheToken`): every token the cache accepts, by hash,
   * with the role and namespace bound to it. `[]` while only the legacy token exists.
   */
  readonly TURBO_CACHE_TOKENS?: string | undefined;
  /**
   * Worker secret, migration only: the single token CI used before STA-3969 (vault ci-build `/ci/turbo`
   * TURBO_TOKEN, which pull requests read). Accepted in `TURBO_CACHE_LEGACY_NAMESPACE` only.
   */
  readonly TURBO_CACHE_TOKEN?: string | undefined;
  /** The namespace of the legacy token (`pr`); required while the legacy token is set. */
  readonly TURBO_CACHE_LEGACY_NAMESPACE?: string | undefined;
  /** The cutover (ISO 8601 with a zone): the legacy token may write before it and only reads from it on. */
  readonly TURBO_CACHE_LEGACY_WRITES_UNTIL?: string | undefined;
  /** Largest artifact accepted, in bytes. */
  readonly TURBO_CACHE_MAX_ARTIFACT_BYTES?: string | undefined;
  /** Prefix of every R2 key. */
  readonly TURBO_CACHE_KEY_PREFIX?: string | undefined;
  /** Age after which an artifact is a miss, in seconds. */
  readonly TURBO_CACHE_TTL_SECONDS?: string | undefined;
  /** Most hashes one `POST /v8/artifacts` query may ask about. */
  readonly TURBO_CACHE_MAX_QUERY_HASHES?: string | undefined;
  /** The version metadata binding: the id of the Worker version that runs (the deploy smoke's proof, STA-2786). */
  readonly CF_VERSION_METADATA?: { readonly id: string };
}
