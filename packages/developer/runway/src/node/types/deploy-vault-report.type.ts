/**
 * Stackra file contract:
 * Purpose: `DeployVaultReport`, what the vault stage answers (`deployVault`, STA-3858): the project it worked on (absent
 *          when the runway has no `vault` section), every object's change in order, and, when a deploy must stop, why.
 * Boundary: type only; names and statuses only.
 * Runtime: node
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import type { VaultChange } from "#core/types/vault-change.type";

/** The vault stage's answer. */
export interface DeployVaultReport {
  /** The vault project, or absent when the root runway declares no `vault` section (nothing ran). */
  readonly project?: string;
  /** Every object handled, in order. */
  readonly changes: readonly VaultChange[];
  /** Why the deploy stops: a real run with a blocked secret (a Worker refuses an empty binding). */
  readonly stop?: string;
  /** Why a dry run did not read the vault (the job lacks its credentials). */
  readonly unread?: string;
}
