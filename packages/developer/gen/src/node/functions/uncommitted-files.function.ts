/**
 * Stackra file contract:
 * Purpose: `uncommittedFiles(root, paths)`, the paths among `paths` (relative to the member root) that git does not
 *          hold as committed: untracked, or changed in the index or the working tree since `HEAD`. `stackra gen
 *          --adopt-existing-migrations` adopts only committed migrations, since a migration a database applied under
 *          Stackra 0.33 shipped in a commit; a new or edited one meets every 0.34 check (STA-2877).
 * Boundary: reads only, through `git ls-files --others` and `git diff HEAD` run in the member; returns undefined when
 *           git cannot say (git missing, the member is no git checkout, or the checkout has no commit yet), so the
 *           caller holds nothing back. A file git ignores is never reported: a scratch copy inside a repository, as
 *           gen's tests write under `.cache/`, is not part of it.
 * Runtime: node
 * Governing contract: ADR 0159 (amendment of 2026-12-06: a 0.33 app adopts its applied migrations once); STA-2877.
 */
import { execFileSync } from "node:child_process";
import { sep } from "node:path";

/** `git ls-files`: the untracked paths asked about, ignored ones left out, relative to the folder it runs in. */
const UNTRACKED = ["ls-files", "-z", "--others", "--exclude-standard", "--"] as const;

/**
 * `git diff HEAD`: the tracked paths changed since HEAD, staged or not, a newly added file included; `--relative`
 * prints them relative to the folder it runs in. With no HEAD yet it fails, and git cannot say.
 */
const CHANGED = ["diff", "-z", "--name-only", "--no-ext-diff", "--relative", "HEAD", "--"] as const;

/** The NUL-separated paths `git <args>` prints, run in `root`; throws when git fails. */
const listed = (root: string, args: readonly string[]): string[] =>
  execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  })
    .split("\0")
    .filter((path) => path !== "");

/**
 * The paths among `paths` that git holds as uncommitted in the checkout of `root`, or undefined when git cannot say.
 *
 * @param root - the member root; `paths` are relative to it.
 * @param paths - the files to ask about, relative to `root`.
 * @example
 * uncommittedFiles("/repo/services/billing", ["src/modules/billing/database/migrations/0002-backfill.migration.ts"]);
 * // ["src/modules/billing/database/migrations/0002-backfill.migration.ts"] while it is untracked or edited
 */
export function uncommittedFiles(root: string, paths: readonly string[]): string[] | undefined {
  if (paths.length === 0) return [];
  // Git prints forward slashes; `relative` gives the platform's separator.
  const posix = paths.map((path) => path.split(sep).join("/"));
  try {
    const found = new Set([
      ...listed(root, [...UNTRACKED, ...posix]),
      ...listed(root, [...CHANGED, ...posix]),
    ]);
    return paths.filter((_path, index) => found.has(posix[index] ?? ""));
  } catch {
    return undefined;
  }
}
