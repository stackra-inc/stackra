/**
 * Stackra file contract:
 * Purpose: `readLastModified`, when each source file of a docs site last changed (STA-3788), for the sitemap's
 *          `lastmod` and each article's `dateModified`: the date of the last commit that touched it (one `git log`
 *          over the member, newest first), else the file's modification time (a new file, a shallow clone, no git).
 * Boundary: reads git history and file stats; writes nothing. Git failing (not a repository, no binary) is not an
 *           error: every file falls back to its modification time. Dates are ISO 8601 strings.
 * Runtime: node
 * Governing contract: ADR 0301 (decision 3: sitemaps); STA-3788.
 */
import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { relative } from "node:path";

/** The marker that opens a commit's line in the log, so a file name can never be read as a date. */
const COMMIT = "\u0001";

/**
 * The commit date of every file under `root` that git knows, by its path relative to `root`.
 *
 * @param root - the member root.
 */
function commitDates(root: string): Map<string, string> {
  const dates = new Map<string, string>();
  let log: string;
  try {
    log = execFileSync(
      "git",
      ["log", `--format=${COMMIT}%cI`, "--name-only", "--relative", "--", "."],
      {
        cwd: root,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      },
    );
  } catch {
    return dates;
  }
  let date = "";
  for (const line of log.split("\n")) {
    if (line.startsWith(COMMIT)) date = line.slice(COMMIT.length).trim();
    // Newest first: the first date seen for a file is its last change.
    else if (line !== "" && date !== "" && !dates.has(line)) dates.set(line, date);
  }
  return dates;
}

/**
 * When each of `files` last changed, by its key.
 *
 * @param root - the member root, where git runs.
 * @param files - each file's key (its path in the docs-site input) and absolute path.
 * @example
 * readLastModified("/repo/apps/docs", [{ key: "docs/index.mdx", path: "/repo/apps/docs/src/docs/index.mdx" }]);
 */
export function readLastModified(
  root: string,
  files: readonly { readonly key: string; readonly path: string }[],
): Record<string, string> {
  const dates = commitDates(root);
  const found: Record<string, string> = {};
  for (const file of files) {
    const committed = dates.get(relative(root, file.path).split("\\").join("/"));
    if (committed !== undefined) found[file.key] = new Date(committed).toISOString();
    else {
      try {
        found[file.key] = statSync(file.path).mtime.toISOString();
      } catch {
        // A file that vanished between listing and stat has no date; the sitemap leaves its lastmod out.
      }
    }
  }
  return found;
}
