/**
 * Stackra file contract:
 * Purpose: `SandboxFileEntry`, one entry `SandboxHost.listFiles` gives for a folder in a sandbox: its absolute path,
 *          whether it is a file or a folder, and a file's size.
 * Boundary: a type only, plain data; entries are sorted by path.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: files).
 */

/**
 * A folder entry.
 *
 * @example
 * const entry: SandboxFileEntry = { path: "/workspace/package.json", kind: "file", size: 1204 };
 */
export interface SandboxFileEntry {
  /** The absolute path inside the sandbox. */
  readonly path: string;

  /** A file or a folder. */
  readonly kind: "file" | "directory";

  /** A file's size in bytes; 0 for a folder. */
  readonly size: number;
}
