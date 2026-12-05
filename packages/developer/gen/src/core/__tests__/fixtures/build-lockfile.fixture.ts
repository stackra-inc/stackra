/**
 * Stackra file contract:
 * Purpose: test fixture: the main document of a workspace `pnpm-lock.yaml` (version 9) for the Compose proof's two
 *          members: `services/catalogue` (the engine package and `ms`) and `services/channels` (the engine package,
 *          `kleur` and `pg`, whose dependencies include a peer-suffixed snapshot), with a dev dependency, a
 *          workspace-only package the members never reach, a catalog and an override.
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
  overrides: { "left-pad": "1.3.0" },
  importers: {
    ".": { devDependencies: { vitest: { specifier: "5.0.5", version: "5.0.5" } } },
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
  },
});
