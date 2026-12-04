/**
 * Stackra file contract:
 * Purpose: `AppEnginePin`, the engine version a created app's root package.json names, and under which key:
 *          `stackra.engine` (the neutral key, from 0.34.0) or `stackra.encore` (deprecated for one release).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, items A49 (class 2) and A56.
 */

/** An app's engine pin. */
export type AppEnginePin = {
  /** The version the app names. */
  readonly version: string;

  /** The key it was read from; `encore` is the deprecated spelling. */
  readonly key: "engine" | "encore";
};
