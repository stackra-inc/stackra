/**
 * Stackra file contract:
 * Purpose: `SandboxOutputChunk`, one piece of a command's output as `SandboxHost.exec` streams it to the caller's
 *          `onOutput`: which stream it came from and its text.
 * Boundary: a type only. Chunks arrive in order per stream; a driver that cannot stream sends each stream as one chunk
 *           when the command ends, so a caller never depends on chunk sizes.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: exec with streamed output).
 */

/**
 * A piece of output.
 *
 * @example
 * const chunk: SandboxOutputChunk = { stream: "stdout", text: "PASS src/a.test.ts\n" };
 */
export interface SandboxOutputChunk {
  /** The stream it came from. */
  readonly stream: "stdout" | "stderr";

  /** Its text, UTF-8. */
  readonly text: string;
}
