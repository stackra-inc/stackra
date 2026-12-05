/**
 * Stackra file contract:
 * Purpose: `BUILD_DROPPABLE_PEERS`, the optional peers a build folder's lockfile subset may leave out (STA-3273, review
 *          R4-M4): the test and build tools a package declares as optional peers for its own testing entry and the
 *          workspace resolved for its tests (vitest, vite, @stackra/testing, type packages, TypeScript). Every other
 *          optional peer a kept package declares is kept, since a package may import a runtime driver that way, lazily
 *          (a database or cache client, an ORM driver, React), and an image without it fails only on the first call
 *          down that path.
 * Boundary: data only; `planBuildLockfile` reads it. `names` match exactly, `scopes` by their `@scope/` prefix.
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; STA-3273.
 */

/** The optional peers a production install may leave out: test and build tools only. */
export const BUILD_DROPPABLE_PEERS = Object.freeze({
  /** Exact package names. */
  names: Object.freeze([
    "@stackra/testing",
    "@stackra/vitest-config",
    "happy-dom",
    "jiti",
    "jsdom",
    "playwright",
    "testcontainers",
    "tsdown",
    "typescript",
    "vite",
    "vitest",
  ]),
  /** Whole scopes, by prefix. */
  scopes: Object.freeze(["@playwright/", "@testcontainers/", "@types/", "@vitest/"]),
});
