/**
 * Stackra file contract:
 * Purpose: `VaultFolderState`, what one vault run remembers about folders (`ensureVaultFolder`, STA-3858): the folder
 *          names under each parent already listed, and, in a dry run, the folders that would be created, so a child of
 *          a missing folder is listed without asking the vault about a parent that does not exist.
 * Boundary: type only; folder paths and project ids, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */

/** What a run remembers about folders. */
export interface VaultFolderState {
  /** The folder names under each parent already listed, by `<project id>/<environment>:<parent>`. */
  readonly listed: Map<string, Set<string>>;
  /** Folders a dry run would create, by `<project id>/<environment>:<path>`. */
  readonly missing: Set<string>;
  /** Whether this is a dry run. */
  readonly dryRun: boolean;
}
