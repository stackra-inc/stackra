/**
 * Stackra file contract:
 * Purpose: unit tests of `treeFingerprint` over a real git repository: it is stable while nothing changes; a change to
 *          a tracked file, staged or not, and a new untracked file (by name or by contents) change it; an ignored path
 *          and a `.gitignore`d file do not; outside a git checkout it is `undefined`.
 * Boundary: test only; runs git in a temporary folder with a fixed identity, so it needs git on the PATH.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3633.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { treeFingerprint } from "#node/functions/tree-fingerprint.function";

/** A git repository with one commit of `a.txt`, and `.stackra/` ignored. */
function repository(): string {
  const root = mkdtempSync(join(tmpdir(), "fingerprint-"));
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: root,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "t",
        GIT_AUTHOR_EMAIL: "t@example.com",
        GIT_COMMITTER_NAME: "t",
        GIT_COMMITTER_EMAIL: "t@example.com",
      },
    });
  git("init", "-q");
  writeFileSync(join(root, "a.txt"), "one\n");
  writeFileSync(join(root, ".gitignore"), "ignored/\n");
  git("add", ".");
  git("commit", "-q", "--no-verify", "-m", "init");
  return root;
}

describe(treeFingerprint, () => {
  it("is stable while nothing changes, and names the commit", () => {
    const root = repository();
    const first = treeFingerprint(root);
    expect(first?.head).toMatch(/^[0-9a-f]{40}$/);
    expect(treeFingerprint(root)).toEqual(first);
  });

  it("changes with a tracked edit and with an untracked file's name or contents", () => {
    const root = repository();
    const clean = treeFingerprint(root)?.fingerprint;
    writeFileSync(join(root, "a.txt"), "two\n");
    const edited = treeFingerprint(root)?.fingerprint;
    expect(edited).not.toBe(clean);
    writeFileSync(join(root, "b.txt"), "new\n");
    const added = treeFingerprint(root)?.fingerprint;
    expect(added).not.toBe(edited);
    writeFileSync(join(root, "b.txt"), "newer\n");
    expect(treeFingerprint(root)?.fingerprint).not.toBe(added);
  });

  it("leaves out the ignored paths and the .gitignore'd files", () => {
    const root = repository();
    const before = treeFingerprint(root, [".stackra/gates.json"])?.fingerprint;
    mkdirSync(join(root, ".stackra"));
    writeFileSync(join(root, ".stackra/gates.json"), "{}\n");
    mkdirSync(join(root, "ignored"));
    writeFileSync(join(root, "ignored/x.txt"), "x\n");
    expect(treeFingerprint(root, [".stackra/gates.json"])?.fingerprint).toBe(before);
  });

  it("is undefined outside a git checkout", () => {
    expect(treeFingerprint(mkdtempSync(join(tmpdir(), "no-git-")))).toBeUndefined();
  });
});
