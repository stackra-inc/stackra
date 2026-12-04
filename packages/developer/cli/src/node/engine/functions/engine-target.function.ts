/**
 * Stackra file contract:
 * Purpose: `engineTarget(platform, arch)`, the vendor's build name for this machine (`darwin_arm64`, `darwin_amd64`,
 *          `linux_arm64`, `linux_amd64`), or undefined on a platform the engine has no build for here.
 * Boundary: pure. Unlike the vendor's install script, an unknown platform is not guessed as Linux x64: it is
 *           undefined, and the delivery refuses it by name (questionnaire V3: no `dev` on an unknown platform).
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8 (macOS and Linux first; WSL2 reports `linux`).
 */
import type { EngineTarget } from "#node/engine/types/engine-target.type";

/** Node's architecture names to the vendor's. */
const ARCH: Readonly<Record<string, "arm64" | "amd64">> = { arm64: "arm64", x64: "amd64" };

/**
 * The engine build for a platform.
 *
 * @param platform - `process.platform`.
 * @param arch - `process.arch`.
 * @example
 * engineTarget("darwin", "arm64"); // "darwin_arm64"
 * engineTarget("win32", "x64"); // undefined
 */
export function engineTarget(platform: string, arch: string): EngineTarget | undefined {
  const cpu = ARCH[arch];
  if (cpu === undefined) return undefined;
  if (platform === "darwin") return `darwin_${cpu}`;
  if (platform === "linux") return `linux_${cpu}`;
  return undefined;
}
