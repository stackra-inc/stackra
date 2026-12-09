/**
 * Stackra file contract:
 * Purpose: `vaultFolderState(dryRun)`, a fresh `VaultFolderState` for one vault run (STA-3858): nothing listed, nothing
 *          missing yet.
 * Boundary: pure; builds empty collections only.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import type { VaultFolderState } from "#core/types/vault-folder-state.type";

/**
 * A fresh folder state.
 *
 * @example
 * const state = vaultFolderState(true); // a dry run's
 */
export function vaultFolderState(dryRun: boolean): VaultFolderState {
  return { listed: new Map(), missing: new Set(), dryRun };
}
