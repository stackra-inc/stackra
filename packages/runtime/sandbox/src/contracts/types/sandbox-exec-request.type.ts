/**
 * Stackra file contract:
 * Purpose: `SandboxExecRequest`, one command `SandboxHost.exec` runs in a sandbox: its argument vector, working
 *          folder, extra environment, standard input, time limit, and where its output streams.
 * Boundary: a type only. The command is an argument vector, never a shell line, so nothing is re-parsed on the way
 *           (a caller that wants a shell passes `["sh", "-c", line]` itself). `timeoutMs` is required: every command
 *           ends; a command past it is killed and its result says `timedOut`.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: exec with streamed output, an exit code and a time limit).
 */
import type { SandboxOutputChunk } from "#contracts/types/sandbox-output-chunk.type";

/**
 * A command to run.
 *
 * @example
 * const request: SandboxExecRequest = { command: ["pnpm", "test"], cwd: "/workspace", timeoutMs: 600_000 };
 */
export interface SandboxExecRequest {
  /** The program and its arguments. */
  readonly command: readonly string[];

  /** The working folder inside the sandbox; the image's default when absent. */
  readonly cwd?: string;

  /** Extra environment for this command only, never a secret. */
  readonly env?: Readonly<Record<string, string>>;

  /** Text written to the command's standard input, then closed. */
  readonly stdin?: string;

  /** The longest the command may run, in milliseconds. */
  readonly timeoutMs: number;

  /** Receives the output as it arrives. */
  readonly onOutput?: (chunk: SandboxOutputChunk) => void;
}
