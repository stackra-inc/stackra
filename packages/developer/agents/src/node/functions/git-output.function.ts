/**
 * Stackra file contract:
 * Purpose: `gitOutput(root, args)`, the standard output of a read-only `git` command in the repository, or null when
 *          git fails (no such ref, not a checkout); its standard error is captured, never printed.
 * Boundary: runs `git` only, read-only by contract of its callers; 64 MiB of output at most.
 * Runtime: node
 * Governing contract: ADR 0502; STA-2941.
 */
import { execFileSync } from "node:child_process";

/**
 * The git command's standard output.
 *
 * @param root - the repository's root.
 * @param args - git's arguments.
 * @returns the output, or null on failure.
 * @example
 * gitOutput("/repo", ["branch", "--show-current"]); // "main\n"
 */
export function gitOutput(root: string, args: readonly string[]): string | null {
  try {
    return execFileSync("git", [...args], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 64 << 20,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    return null;
  }
}
