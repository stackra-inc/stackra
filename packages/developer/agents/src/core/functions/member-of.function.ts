/**
 * Stackra file contract:
 * Purpose: `memberOf(path)`, the workspace member a repository path belongs to (`packages/<category>/<name>`,
 *          `apps/<name>`, `services/<name>`).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */

/**
 * The member's folder, or undefined for a path outside one.
 *
 * @param path - a repository-relative path.
 * @example
 * memberOf("packages/developer/cli/src/a.ts"); // "packages/developer/cli"
 */
export function memberOf(path: string): string | undefined {
  return (
    /^packages\/[^/]+\/[^/]+(?=\/)/.exec(path)?.[0] ??
    /^(?:apps|services)\/[^/]+(?=\/)/.exec(path)?.[0]
  );
}
