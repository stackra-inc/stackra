/**
 * Stackra file contract:
 * Purpose: `RuntimeAssembly`, what one run of the experimental runtime-folder writer did (STA-3269): the files it
 *          wrote and deleted, the package links it made, and the refusals that stopped it.
 * Boundary: a type only; `experimentalAssembleRuntimeFolder` returns it and `experimentalWatchRuntimeFolder` hands it
 *           to its callback with the time the sync took. Paths are relative to `.stackra/runtime/`.
 * Runtime: node
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); STA-3269.
 */
import type { GenError } from "#core/types/gen-error.type";

/** What one assembly did, for the caller's log and for the reload timing of the spike. */
export interface RuntimeAssembly {
  /** Files written because they were new or their text changed, relative to the runtime root. */
  readonly written: readonly string[];

  /** Files deleted because the plan no longer has them, relative to the runtime root. */
  readonly deleted: readonly string[];

  /** Package links made or replaced, relative to the runtime root. */
  readonly linked: readonly string[];

  /** The refusals; when there is one, nothing was written. */
  readonly errors: readonly GenError[];
}
