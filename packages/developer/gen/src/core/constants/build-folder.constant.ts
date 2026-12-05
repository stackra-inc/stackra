/**
 * Stackra file contract:
 * Purpose: `BUILD_FOLDER`, the names of the build folder (loop 1 step 10, STA-3273): `.stackra/build/<group>/` is the
 *          clean export one image is built from. It holds the same engine app the runtime folder holds
 *          (`planRuntimeFolder`), but no package links: a lockfile subset of the workspace's and a `package.json` of
 *          the direct dependencies, so the image's frozen install makes real `node_modules` (the spike's finding: the
 *          dev folder links into the workspace store, which an image build would copy whole). Beside the app it holds
 *          the build facts (`stackra-build.json`) Runway reads and the migrator (`stackra-migrate.mjs`) Runway's
 *          one-off container runs.
 * Boundary: constant strings only. Only the experimental exporter (`experimentalExportBuildFolder`) reads them, so no
 *           default gen run writes a build folder.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendments of 2026-12-05); ADR 0352 (gen is Runway's build step); the 2026-12-04 loop 1
 *                     plan, step 10 and item A2 (`.stackra/` is the build folder).
 */

/** The build folder's names. */
export const BUILD_FOLDER = Object.freeze({
  /** The build folders' parent, relative to the repository root; one child per topology group. */
  root: ".stackra/build",
  /** The facts file inside one build folder: the group's services and resources, for Runway. */
  facts: "stackra-build.json",
  /** The migrator inside one build folder: applies each database's migrations before the app starts. */
  migrator: "stackra-migrate.mjs",
  /** The Postgres client the migrator uses, taken at its locked version when a database exists. */
  migratorClient: Object.freeze({ name: "pg" }),
});
