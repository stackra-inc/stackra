/**
 * Stackra file contract:
 * Purpose: `serviceKeysOf(dirs)`, the service member keys among the repository's member folders, the list the root
 *          runway's placement is checked against: `services/<name>`, and `services/<product>/<name>` for a service
 *          inside a product folder (STA-2936), each keyed by its own folder name.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0296 (decision 2: nothing runs unplaced); STA-2936 (product folders).
 */

/** A service member folder, flat or inside one product folder. */
const SERVICE_DIR = /^services\/(?:[^/]+\/)?([^/]+)$/;

/**
 * The service keys of `dirs`, in their order.
 *
 * @param dirs - repository-relative member folders.
 * @example
 * serviceKeysOf(["apps/console", "services/health", "services/academy/people"]); // ["health", "people"]
 */
export function serviceKeysOf(dirs: readonly string[]): string[] {
  return dirs.flatMap((dir) => {
    const key = SERVICE_DIR.exec(dir)?.[1];
    return key === undefined ? [] : [key];
  });
}
