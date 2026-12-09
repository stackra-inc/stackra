/**
 * Stackra file contract:
 * Purpose: `VaultRunOptions`, how `provisionVault` and `ensureGeneratedSecrets` run: as a dry run (`--names`: read the
 *          vault's names, list what would be created, write nothing), where each line goes, and, for the secrets, the
 *          generator context (a test passes fixed randomness and time).
 * Boundary: type only; no value in it.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import type { SecretGeneratorContext } from "#core/types/secret-generator-context.type";

/** How a vault run runs. */
export interface VaultRunOptions {
  /** List what would be created; write nothing. */
  readonly dryRun: boolean;
  /** Receives each line (`vaultChangeLine`), names only. */
  readonly log: (line: string) => void;
  /** The generators' context; `defaultGeneratorContext` of the layout's environment and project when absent. */
  readonly context?: SecretGeneratorContext;
}
