/**
 * Stackra file contract:
 * Purpose: test fixture: the main document of a workspace `pnpm-lock.yaml` (version 9) for the Compose proof's two
 *          members: `services/catalogue` (the engine package and `ms`) and `services/channels` (the engine package,
 *          `kleur` and `pg`, whose dependencies include a peer-suffixed snapshot), with a dev dependency, a newer `pg`
 *          the workspace root resolves and no member reaches, a git package with no integrity hash, a catalog, an
 *          override, and patches of `kleur` (reached) and `vitest` (not reached).
 * Boundary: test only; every integrity hash is test data, never a real package's.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10 (review H3).
 */

/** An obviously fake integrity hash for `name`. */
const integrity = (name: string): { integrity: string } => ({ integrity: `sha512-test-${name}` });

/** The lockfile's main document. */
export const BUILD_LOCKFILE = Object.freeze({
  lockfileVersion: "9.0",
  settings: { autoInstallPeers: true, excludeLinksFromLockfile: false },
  catalogs: { default: { ms: { specifier: "2.1.3", version: "2.1.3" } } },
  overrides: { "ms@<2.1.3": "2.1.3" },
  patchedDependencies: {
    "kleur@4.1.5": { hash: "test-kleur-patch-hash", path: "patches/kleur@4.1.5.patch" },
    "vitest@5.0.5": { hash: "test-vitest-patch-hash", path: "patches/vitest@5.0.5.patch" },
  },
  importers: {
    ".": {
      devDependencies: { vitest: { specifier: "5.0.5", version: "5.0.5" } },
      dependencies: { pg: { specifier: "8.23.1", version: "8.23.1" } },
    },
    "services/catalogue": {
      dependencies: {
        "encore.dev": { specifier: "1.58.10", version: "1.58.10" },
        ms: { specifier: "catalog:", version: "2.1.3" },
      },
      devDependencies: { vitest: { specifier: "5.0.5", version: "5.0.5" } },
    },
    "services/channels": {
      dependencies: {
        "encore.dev": { specifier: "1.58.10", version: "1.58.10" },
        kleur: { specifier: "4.1.5", version: "4.1.5" },
        pg: { specifier: "8.13.1", version: "8.13.1" },
      },
    },
  },
  packages: {
    "encore.dev@1.58.10": { resolution: integrity("encore") },
    "kleur@4.1.5": { resolution: integrity("kleur") },
    "ms@2.1.3": { resolution: integrity("ms") },
    "pg@8.13.1": { resolution: integrity("pg") },
    "pg-pool@3.7.0": { resolution: integrity("pg-pool"), peerDependencies: { pg: ">=8.0" } },
    "pg-cloudflare@1.1.1": { resolution: integrity("pg-cloudflare") },
    "vitest@5.0.5": { resolution: integrity("vitest") },
    "pg@8.23.1": { resolution: integrity("pg-newer") },
    "gitpkg@1.0.0": {
      resolution: { type: "git", repo: "https://example.invalid/gitpkg.git", commit: "abc" },
    },
  },
  snapshots: {
    "encore.dev@1.58.10": {},
    "kleur@4.1.5": {},
    "ms@2.1.3": {},
    "pg@8.13.1": {
      dependencies: { "pg-pool": "3.7.0(pg@8.13.1)" },
      optionalDependencies: { "pg-cloudflare": "1.1.1" },
    },
    "pg-pool@3.7.0(pg@8.13.1)": { dependencies: { pg: "8.13.1" } },
    "pg-cloudflare@1.1.1": { optional: true },
    "vitest@5.0.5": {},
    "pg@8.23.1": {},
    "gitpkg@1.0.0": {},
  },
});

/** What each member's package.json declares, as the fixture lockfile records it. */
export const BUILD_MANIFESTS: Readonly<Record<string, Readonly<Record<string, string>>>> =
  Object.freeze({
    "services/catalogue": { "encore.dev": "1.58.10", ms: "catalog:" },
    "services/channels": { "encore.dev": "1.58.10", kleur: "4.1.5", pg: "8.13.1" },
  });

/** The workspace's patch paths, as its pnpm-workspace.yaml names them. */
export const BUILD_PATCHES: Readonly<Record<string, string>> = Object.freeze({
  "kleur@4.1.5": "patches/kleur@4.1.5.patch",
  "vitest@5.0.5": "patches/vitest@5.0.5.patch",
});
