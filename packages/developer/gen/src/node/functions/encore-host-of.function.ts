/**
 * Stackra file contract:
 * Purpose: `encoreHostOf(root, repository)`, the existing app a service member belongs to: the nearest folder above
 *          the member and below the repository root that holds an `encore.app` (ADR 0091, amendment of 2026-11-30), or
 *          undefined for a standalone service, which is its own app with `encore.app` at its root (amendment of
 *          2026-11-09). `encoreApp` reads it to write the host's tsconfig block, and `probeOwnership` to scope the
 *          probe routes to one app.
 * Boundary: existence checks only; writes nothing. A member at the repository root, or with no repository root, has
 *           no host.
 * Runtime: node
 * Governing contract: ADR 0091 (amendments of 2026-11-09, 2026-11-30 and 2026-12-05); STA-2932; STA-3274.
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

/** The app file whose folder is an app. */
const ENCORE_APP = "encore.app";

/**
 * The folder of the existing app that holds the member at `root`, or undefined.
 *
 * @param root - the member root.
 * @param repository - the repository root above it (`repositoryRootOf`), or undefined.
 * @example
 * encoreHostOf("/repo/services/academy/sales", "/repo"); // "/repo/services", when services/encore.app exists
 */
export function encoreHostOf(root: string, repository: string | undefined): string | undefined {
  if (repository === undefined || repository === root) return undefined;
  for (let directory = dirname(root); directory !== repository; directory = dirname(directory)) {
    if (existsSync(join(directory, ENCORE_APP))) return directory;
    if (dirname(directory) === directory) return undefined;
  }
  return undefined;
}
