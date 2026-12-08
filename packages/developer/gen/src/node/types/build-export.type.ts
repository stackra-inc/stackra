/**
 * Stackra file contract:
 * Purpose: `BuildExport`, what one run of the experimental build-folder exporter did (loop 1 step 10, STA-3273): the
 *          folder it wrote, the files in it, the build facts, and the refusals that stopped it.
 * Boundary: a type only; `experimentalExportBuildFolder` returns it. Paths in `written` are relative to the folder.
 * Runtime: node
 * Governing contract: ADR 0352 (gen is Runway's build step); loop 1 plan, step 10.
 */
import type { BuildFolderFacts } from "#core/types/build-folder-facts.type";
import type { GenError } from "#core/types/gen-error.type";

/** What one export did. */
export interface BuildExport {
  /** The build folder, relative to the repository root (`.stackra/build/app`). */
  readonly folder: string;
  /** Every file written, relative to the folder; empty when refused. */
  readonly written: readonly string[];
  /** The facts written to the folder's `stackra-build.json`; absent when refused. */
  readonly facts?: BuildFolderFacts;
  /** The optional peers (test and build tools) the production install leaves out, sorted (R4-M4, STA-3273). */
  readonly droppedPeers?: readonly string[];
  /** The refusals; when there is one, nothing was written and the old folder was left as it was. */
  readonly errors: readonly GenError[];
}
