/**
 * Stackra file contract:
 * Purpose: `RegistryEnv`: the bindings, the secret, the vars and the version metadata binding of `stackra-registry`.
 * Boundary: types only; `readSettings` parses the vars.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3, 9, 19); ADR 0173 (secrets); ADR 0536 (the version proof).
 */
import type { D1Database } from "#src/interfaces/d1-database.interface";
import type { KvNamespace } from "#src/interfaces/kv-namespace.interface";
import type { R2Bucket } from "#src/interfaces/r2-bucket.interface";
import type { RateLimiter } from "#src/interfaces/rate-limiter.interface";
import type { VarValue } from "#src/interfaces/var-value.type";

/** The bindings, the secret and the vars of `stackra-registry`. */
export interface RegistryEnv {
  /** The D1 database binding that holds the registry tables. */
  readonly DB: D1Database;
  /** The R2 bucket binding that holds the tarballs. */
  readonly TARBALLS: R2Bucket;
  /** The KV namespace binding for the packument and OIDC key caches. */
  readonly CACHE: KvNamespace;
  /** The rate limiting bindings (wrangler.jsonc `ratelimits`, STA-3976 F5): reads, writes, anonymous unpacks. */
  readonly READ_LIMIT: RateLimiter;
  readonly WRITE_LIMIT: RateLimiter;
  readonly UNPACK_LIMIT: RateLimiter;
  /** PKCS#8 PEM of the ECDSA P-256 signing key (sops `ci/production/registry`). */
  readonly REGISTRY_SIGNING_KEY: string;
  /** The version metadata binding: the id of the Worker version that runs (the deploy smoke's proof, STA-2786). */
  readonly CF_VERSION_METADATA?: { readonly id: string };
  readonly [variable: `REGISTRY_${string}`]: VarValue;
}
