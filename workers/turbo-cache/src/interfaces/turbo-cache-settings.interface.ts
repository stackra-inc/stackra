/**
 * Stackra file contract:
 * Purpose: the cache's settings once read and checked from the environment: the hashed tokens with their scopes, the
 *          optional legacy token and the limits.
 * Boundary: a type only; read-settings.ts builds it, handle-request.ts and resolve-identity.ts read it.
 * Runtime: worker
 * Governing contract: ADR 0026 (amendment 2026-12-09: scoped tokens); configuration not code (the batch rules).
 */
import type { TurboCacheLegacyToken } from "./turbo-cache-legacy-token.interface";
import type { TurboCacheToken } from "./turbo-cache-token.interface";

/** The checked settings and tokens. */
export interface TurboCacheSettings {
  /** The hashed tokens (`TURBO_CACHE_TOKENS`); may be empty while the legacy token is set. */
  readonly tokens: readonly TurboCacheToken[];
  /** The migration token (`TURBO_CACHE_TOKEN`), when it is still set. */
  readonly legacy?: TurboCacheLegacyToken | undefined;
  /** Largest artifact accepted, in bytes (a positive integer). */
  readonly maxArtifactBytes: number;
  /** Prefix of every R2 key (may be empty). */
  readonly keyPrefix: string;
  /** Age after which an artifact is a miss, in seconds (a positive integer). */
  readonly ttlSeconds: number;
  /** Most hashes one `POST /v8/artifacts` query may ask about (a positive integer). */
  readonly maxQueryHashes: number;
}
