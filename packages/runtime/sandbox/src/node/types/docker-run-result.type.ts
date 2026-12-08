/**
 * Stackra file contract:
 * Purpose: `DockerRunResult`, how one `docker` CLI call of the `docker` `SandboxHost` driver ended: its exit code, its
 *          standard output as bytes (a file read is binary), its standard error as text, and whether the time limit
 *          killed it.
 * Boundary: a type only.
 * Runtime: node
 * Governing contract: ADR 0543 (decision 3: Docker for local runs, the conformance suite and CI).
 */

/** A finished docker call. */
export interface DockerRunResult {
  /** The exit code; 127 when the CLI could not start. */
  readonly code: number;

  /** What the command wrote to standard output, as bytes. */
  readonly stdout: Buffer;

  /** What the command wrote to standard error, as text. */
  readonly stderr: string;

  /** True when the time limit killed the call. */
  readonly timedOut: boolean;
}
