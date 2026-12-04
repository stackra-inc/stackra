/**
 * Stackra file contract:
 * Purpose: `EngineTarget`, the vendor's name for one platform build of the engine, as its release file names and its
 *          own install script spell it (`<os>_<arch>`, with `amd64` for x64).
 * Boundary: type only. WSL2 reports `linux`, so it uses the Linux builds; Windows has no target here and is refused.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8; questionnaire V5.
 */

/** One platform build of the engine. */
export type EngineTarget = "darwin_arm64" | "darwin_amd64" | "linux_arm64" | "linux_amd64";
