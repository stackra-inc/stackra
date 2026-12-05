/**
 * Stackra file contract:
 * Purpose: `EnginePlace`, where the pinned engine of this machine comes from and goes to: its version and platform
 *          build, its cache folder, its archive's address and the pinned checksum that archive must match.
 * Boundary: type only; `enginePlace` builds it from the environment, the platform and the pinned tables.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8.
 */
import type { EngineTarget } from "#node/engine/types/engine-target.type";

/** The pinned engine's places on this machine. */
export type EnginePlace = {
  /** The pinned version (`ENGINE_VERSION`). */
  readonly version: string;

  /** This machine's platform build. */
  readonly target: EngineTarget;

  /** The version's cache folder (`engineCacheDir`). */
  readonly dir: string;

  /** The user folder the cache lives in (`engineCacheBase`): `STACKRA_ENGINE_CACHE`, `XDG_CACHE_HOME` or `~/.cache`. */
  readonly base: string;

  /** Whether `base` is the default `~/.cache`, which `secureEngineCache` checks for its owner only. */
  readonly defaultBase: boolean;

  /** The archive's address on the release host or the configured mirror. */
  readonly url: string;

  /** The archive's pinned SHA-256 (`ENGINE_CHECKSUMS`). */
  readonly sha256: string;
};
