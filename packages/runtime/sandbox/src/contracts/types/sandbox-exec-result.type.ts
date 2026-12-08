/**
 * Stackra file contract:
 * Purpose: `SandboxExecResult`, how a command `SandboxHost.exec` ran ended: its exit code, its whole output, how long
 *          it took and whether its time limit killed it.
 * Boundary: a type only, plain data. A command that fails is a result with a non-zero `exitCode`, never a rejection; a
 *           rejection means the sandbox or the provider failed.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2).
 */

/**
 * A finished command.
 *
 * @example
 * const result: SandboxExecResult = { exitCode: 0, stdout: "ok\n", stderr: "", durationMs: 812, timedOut: false };
 */
export interface SandboxExecResult {
  /** The exit code; non-zero when the command failed or was killed. */
  readonly exitCode: number;

  /** Everything it wrote to standard output. */
  readonly stdout: string;

  /** Everything it wrote to standard error. */
  readonly stderr: string;

  /** Its wall time in whole milliseconds, for metering. */
  readonly durationMs: number;

  /** True when its time limit stopped it. */
  readonly timedOut: boolean;
}
