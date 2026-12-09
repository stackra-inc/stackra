/**
 * Stackra file contract:
 * Purpose: `BuildFolderPlan`, one planned build folder (`.stackra/build/<group>/`): its files (the engine app, the
 *          pinned `package.json`, the facts file and, with a database, the migrator), the facts themselves, and the
 *          refusals.
 * Boundary: type only; the exporter writes nothing when `errors` holds a refusal.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); loop 1 plan, step 10.
 */
import type { BuildFolderFacts } from "#core/types/build-folder-facts.type";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";

/** A planned build folder. */
export interface BuildFolderPlan {
  /** Every file, relative to the build folder, sorted by path. */
  readonly files: readonly GeneratedFile[];
  /** The facts the folder's `stackra-build.json` holds. */
  readonly facts: BuildFolderFacts;
  /** Each local tarball package to copy: its path in the folder (`tarballs/<file>`) and its path from the root. */
  readonly tarballs: Readonly<Record<string, string>>;
  /** The optional peers (test and build tools) the lockfile subset left out, sorted, for the exporter to report. */
  readonly droppedPeers: readonly string[];
  /** The refusals; nothing is written when there is one. */
  readonly errors: readonly GenError[];
}
