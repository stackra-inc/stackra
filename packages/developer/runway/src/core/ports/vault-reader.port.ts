/**
 * Stackra file contract:
 * Purpose: the `VaultReader` port (STA-3856 gap G1): reads named secrets from one vault folder for a step that must
 *          hand them to what uses them, such as a Compose stack's containers on its host. It answers only the names
 *          that exist, so the caller can refuse a missing one by NAME before anything runs.
 * Boundary: an abstract class that is its own token. A value answered goes straight to its consumer (the SSH session's
 *           standard input for a Compose stack) and is never logged, printed, written to a file or put in an error;
 *           `VaultWriter` stays the blind writer (ADR 0173: a value is read only where it is used). The `infisical`
 *           driver (`InfisicalVaultReaderDriver`, `./node`) reads the self-hosted vault with the job's machine
 *           identity; the `memory` driver holds a test's values.
 * Runtime: isomorphic
 * Governing contract: ADR 0173; ADR 0544 (decision 7: the self-hosted vault); ADR 0263; STA-3856.
 */
import { Port } from "@stackra/contracts";

/** Where a deploy step reads the secrets it hands on. */
export abstract class VaultReader extends Port {
  /**
   * The values of `names` at `path` (`<project>/<environment>:/<folder>`), by name; a name the vault does not hold is
   * absent from the answer.
   */
  abstract read(path: string, names: readonly string[]): Promise<ReadonlyMap<string, string>>;
}
