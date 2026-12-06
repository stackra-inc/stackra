/**
 * Stackra file contract:
 * Purpose: `repositoryRootOf(root)`, the repository root above a member: the nearest folder at or above it that holds
 *          `pnpm-workspace.yaml`, as `@stackra/runway` finds it. `encoreApp` (the stray app file and the removed
 *          engine block), `readRunwayConfig` (the root's service defaults) and `probeOwnership` (the declared services
 *          and `probes.service`) read the root runway and the workspace file there.
 * Boundary: existence checks only; writes nothing. Undefined when no folder up to the file system root holds the
 *           workspace file (a member outside any workspace).
 * Runtime: node
 * Governing contract: ADR 0296 (decision 2: one root runway, beside the workspace file); STA-1322; STA-3274.
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * The repository root at or above `root`, or undefined.
 *
 * @param root - the member root (absolute, or relative to the working directory).
 * @example
 * repositoryRootOf("/repo/services/orders"); // "/repo"
 */
export function repositoryRootOf(root: string): string | undefined {
  for (let directory = root; ; directory = dirname(directory)) {
    if (existsSync(join(directory, "pnpm-workspace.yaml"))) return directory;
    if (dirname(directory) === directory) return undefined;
  }
}
