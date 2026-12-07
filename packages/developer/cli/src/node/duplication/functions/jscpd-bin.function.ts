/**
 * Stackra file contract:
 * Purpose: `jscpdBin(root)`, the path of the jscpd binary `stackra duplication` runs: the workspace's own
 *          `node_modules/.bin/jscpd`. The core repository installs it as a root dev dependency; an app made by
 *          `stackra create` does not, so the command looks here first and explains instead of crashing on a spawn
 *          error (STA-3462, R4).
 * Boundary: pure; builds a path and reads nothing.
 * Runtime: node
 * Governing contract: rule-gap B-9 (notes handover/testing/rule-gap-list.md); STA-3462.
 */
import { join } from "node:path";

/**
 * The jscpd binary of the workspace at `root`.
 *
 * @param root - the workspace root.
 * @example
 * jscpdBin("/repo"); // "/repo/node_modules/.bin/jscpd"
 */
export function jscpdBin(root: string): string {
  return join(root, "node_modules", ".bin", "jscpd");
}
