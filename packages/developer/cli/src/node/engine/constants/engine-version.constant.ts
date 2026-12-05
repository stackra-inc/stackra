/**
 * Stackra file contract:
 * Purpose: `ENGINE_VERSION`, the one engine version this CLI delivers and runs (questionnaire R16; loop 1 ruling 6
 *          moved it to 1.58.10). Every other place that needs the version reads this constant, so an engine bump is
 *          one change here plus one row in `ENGINE_CHECKSUMS`.
 * Boundary: data only. A delivered or overridden engine that reports another version is refused
 *           (`EngineVersionMismatchError`), and so is an app whose root package.json names another version.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, ruling 6 and step 5 (R16); questionnaire E1, V5, V6.
 */

/** The exact engine version: never a range, never "latest". */
export const ENGINE_VERSION = "1.58.10";
