/**
 * Stackra file contract:
 * Purpose: `treeFingerprint(root, ignore)`, a SHA-256 of the working tree at `root` as git sees it: the commit, every
 *          uncommitted change to a tracked file (staged or not, binary-safe) and every untracked, not-ignored file
 *          with its contents. Two calls agree exactly when no file the gate reads changed in between, so a gate report
 *          carries it and `stackra gates --verify` refuses a report older than the last change.
 * Boundary: runs `git` read-only (`rev-parse`, `diff`, `ls-files`) and reads the untracked files; writes nothing.
 *           `ignore` names repository-relative paths left out (the report file itself, so writing it does not change
 *           the fingerprint). Resolves `undefined` outside a git checkout or when git cannot run, never a made-up
 *           value.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); STA-3633 (a gate report older than the last change is refused).
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The largest git output read, as `changedFiles` allows. */
const MAX_BUFFER = 256 * 1024 * 1024;

/**
 * The fingerprint and commit of the tree at `root`, or `undefined` outside a git checkout.
 *
 * @param root - the workspace root.
 * @param ignore - repository-relative paths left out of the fingerprint.
 * @example
 * treeFingerprint("/work/acme", [".stackra/gates.json"]); // { head: "3f2a…", fingerprint: "9b1c…" }
 */
export function treeFingerprint(
  root: string,
  ignore: readonly string[] = [],
): { readonly head: string; readonly fingerprint: string } | undefined {
  const git = (args: readonly string[]): Buffer | undefined => {
    const result = spawnSync("git", args, { cwd: root, maxBuffer: MAX_BUFFER });
    return result.status === 0 ? result.stdout : undefined;
  };
  const head = git(["rev-parse", "HEAD"])?.toString("utf8").trim();
  if (head === undefined || head === "") return undefined;
  const excluded = ignore.map((path) => `:(exclude)${path}`);
  const diff = git(["diff", "HEAD", "--binary", "--no-ext-diff", "--", ".", ...excluded]);
  const untracked = git([
    "ls-files",
    "--others",
    "--exclude-standard",
    "-z",
    "--",
    ".",
    ...excluded,
  ]);
  if (diff === undefined || untracked === undefined) return undefined;
  const hash = createHash("sha256").update(head).update("\0").update(diff).update("\0");
  const names = untracked.toString("utf8").split("\0").filter(Boolean);
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  for (const name of names.sort()) {
    hash.update(name).update("\0");
    try {
      hash.update(readFileSync(join(root, name)));
    } catch {
      // A file removed between the listing and the read still changes the fingerprint through its name.
      hash.update("<unreadable>");
    }
    hash.update("\0");
  }
  return { head, fingerprint: hash.digest("hex") };
}
