/**
 * Stackra file contract:
 * Purpose: `isDocScoped(path)`, the source files the doc standard governs: a `src/` file of a package, service, app,
 *          worker or shell line (`templates/*`, published with every core release, STA-3930), minus tests, generated
 *          code and declaration files.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0007 (amendment 2026-10-21); STA-3930 (the shell lines joined the scope).
 */

/**
 * True for a source file the doc-standard check reads.
 *
 * @param path - repository-relative path, forward slashes.
 * @example
 * isDocScoped("packages/data/storage/src/core/a.ts"); // true
 */
export function isDocScoped(path: string): boolean {
  if (!/^(packages|services|apps|workers|templates)\/.+\/src\/.+\.(?:tsx?|mts|cts)$/.test(path))
    return false;
  // A package's committed entity list is written by gen and checked by `gen --check`, never documented by hand
  // (STA-1874); only that exact path, so a hand-written `*.gen.ts` stays in scope.
  if (/^packages\/[^/]+\/[^/]+\/src\/node\/entities\.gen\.ts$/.test(path)) return false;
  return !/(__tests__\/|\.test\.(?:tsx?|mts|cts)$|\.d\.(?:ts|mts|cts)$|\/generated\/|encore\.gen\/)/.test(
    path,
  );
}
