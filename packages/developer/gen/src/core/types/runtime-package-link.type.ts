/**
 * Stackra file contract:
 * Purpose: `RuntimePackageLink`, one package link of the experimental runtime folder's `node_modules/` (STA-3269): no
 *          install runs in `.stackra/runtime/`, so each package the members depend on is a link to the folder the
 *          workspace install made.
 * Boundary: a type only; `planRuntimeFolder` lists them and `experimentalAssembleRuntimeFolder` makes them.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); questionnaire section Z, check 1.
 */

/** One `node_modules` entry of the runtime folder: a symbolic link to a package folder another install made. */
export interface RuntimePackageLink {
  /** The link's path relative to the runtime root (`node_modules/ms`, `node_modules/@scope/name`). */
  readonly path: string;

  /** The installed package folder relative to the repository root. */
  readonly target: string;
}
