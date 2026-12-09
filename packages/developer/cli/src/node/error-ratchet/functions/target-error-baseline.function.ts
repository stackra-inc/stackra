/**
 * Stackra file contract:
 * Purpose: `targetErrorBaseline(root, ref?)`, the error-ratchet baseline as the target branch holds it
 *          (`origin/main` by default), so a raised entry can be refused: the baseline may only shrink.
 * Boundary: runs `git show <ref>:<baseline file>` in `root`. Returns `undefined` when git, the ref or the file is not
 *           there (a shallow CI checkout, the first commit of the file, an app): the raise check is then skipped and
 *           the counts are still held to the committed file.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); STA-3950.
 */
import { execFileSync } from "node:child_process";

import { parse } from "yaml";

import { ERROR_RATCHET_BASELINE_FILE } from "#node/error-ratchet/constants/error-ratchet-baseline-file.constant";
import type { ErrorRatchetCounts } from "#node/error-ratchet/types/error-ratchet-counts.type";

/**
 * The baseline at `ref`, or `undefined` when it cannot be read.
 *
 * @param root - the workspace root (a git checkout).
 * @param ref - the branch to compare with.
 * @example
 * targetErrorBaseline(root)?.["no-raw-throw"]?.["packages/runtime/queue"]; // 35
 */
export function targetErrorBaseline(
  root: string,
  ref = "origin/main",
): ErrorRatchetCounts | undefined {
  try {
    const text = execFileSync("git", ["show", `${ref}:${ERROR_RATCHET_BASELINE_FILE}`], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return (parse(text) ?? {}) as ErrorRatchetCounts;
  } catch {
    // stackra-allow-silent-catch: no ref or no file means nothing to compare with; the committed file still holds.
    return undefined;
  }
}
