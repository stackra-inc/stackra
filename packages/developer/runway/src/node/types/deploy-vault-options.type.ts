/**
 * Stackra file contract:
 * Purpose: `DeployVaultOptions`, what the vault stage is asked (`deployVault`, STA-3858): the parsed root runway, the
 *          environment, which steps run (the project part, G4; the secrets part, G3; both by default), whether it is a
 *          dry run (`--names`), the job's environment and where the lines go.
 * Boundary: type only; carries no secret value (credentials are read from `env` by name, by the drivers).
 * Runtime: node
 * Governing contract: ADR 0525 (amendments of 2026-12-09); STA-3858; STA-4008.
 */
import type { RootRunway } from "#core/types/root-runway.type";
import type { SecretGeneratorContext } from "#core/types/secret-generator-context.type";

/** What one vault stage is asked. */
export interface DeployVaultOptions {
  /** The parsed root runway (`readRunway`). */
  readonly runway: RootRunway;
  /** The runway environment. */
  readonly environment: string;
  /** The steps: `project` (project, environment, folders, identities) and `secrets` (generated and copied secrets). */
  readonly steps?: readonly ("project" | "secrets")[];
  /** List what would be created; write nothing. */
  readonly dryRun: boolean;
  /** The job's environment (`process.env` by default), where the drivers read credentials and store ids by name. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** The generators' context; a test passes fixed randomness and time. */
  readonly context?: SecretGeneratorContext;
  /** Receives each line, names only. */
  readonly log: (line: string) => void;
  /**
   * The declared names to make anew (`runway secrets ensure --rotate`, STA-4008); see `VaultRunOptions.rotate`.
   */
  readonly rotate?: readonly string[];
  /**
   * True when `stackra deploy` runs the stage: a `vault` section with `deploy: false` (a CI project the deploy job
   * cannot reach, STA-4008) is then skipped, and only `runway vault ensure` and `runway secrets ensure` run it.
   */
  readonly deploy?: boolean;
}
