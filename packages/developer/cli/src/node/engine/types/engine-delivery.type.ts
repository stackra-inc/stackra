/**
 * Stackra file contract:
 * Purpose: `EngineDelivery`, the outcome of `deliverEngine`: the binary to run, its version, and where it came from
 *          (already in the cache, just downloaded, or a developer's `STACKRA_ENGINE_BINARY` override).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8.
 */

/** A runnable, version-checked engine. */
export type EngineDelivery = {
  /** The absolute path of the engine binary. */
  readonly binary: string;

  /** Its version; always the pinned one (a different one is refused). */
  readonly version: string;

  /** `cache`: delivered earlier; `download`: delivered now; `override`: named by `STACKRA_ENGINE_BINARY`. */
  readonly source: "cache" | "download" | "override";
};
