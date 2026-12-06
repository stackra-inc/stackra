/**
 * Stackra file contract:
 * Purpose: unit tests of `uncommittedFiles`: in a member folder of a git checkout it reports an untracked file, one
 *          edited since HEAD and one staged but never committed, by the member-relative path it was asked with, and
 *          never a committed or an ignored one; it asks nothing for no path; and it is undefined when git cannot say
 *          (no checkout, or a checkout with no commit yet).
 * Boundary: test only; runs `git init` in its own folders under the OS temp folder and removes them. Commits use an
 *           inline identity, no signing and no hooks, so a developer's git settings do not change the result.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0159 (amendment of 2026-12-06); STA-2877.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { uncommittedFiles } from "#node/functions/uncommitted-files.function";

/** The folders written by this file. */
const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** A new empty folder under the OS temp folder. */
const folder = (): string => {
  const root = mkdtempSync(join(tmpdir(), "stackra-uncommitted-files-"));
  roots.push(root);
  return root;
};

/** Runs git in `root` with an inline identity, no signing and no hooks. */
const git = (root: string, ...args: string[]): void => {
  execFileSync(
    "git",
    [
      "-C",
      root,
      "-c",
      "user.name=Stackra test",
      "-c",
      "user.email=test@example.invalid",
      "-c",
      "commit.gpgsign=false",
      "-c",
      "core.hooksPath=/dev/null",
      ...args,
    ],
    { stdio: "ignore" },
  );
};

/** Writes `content` at `path` under `root`, creating its folders. */
const put = (root: string, path: string, content: string): void => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};

/** The migrations folder of the `billing` module, relative to the member root. */
const DIR = "src/modules/billing/database/migrations";

describe(uncommittedFiles, () => {
  it("reports untracked, edited and staged files by the member-relative path, never committed or ignored ones", () => {
    const repo = folder();
    const member = join(repo, "services/billing");
    put(repo, ".gitignore", "scratch/\n");
    put(member, `${DIR}/0001-create-invoices.migration.ts`, "export class A {}\n");
    put(member, `${DIR}/0002-add-note.migration.ts`, "export class B {}\n");
    git(repo, "init", "-q");
    git(repo, "add", "-A");
    git(repo, "commit", "-q", "-m", "shipped");
    // After the commit: 0002 edited, 0003 staged only, 0004 untracked, and an ignored scratch file.
    put(member, `${DIR}/0002-add-note.migration.ts`, "export class B { edited = true }\n");
    put(member, `${DIR}/0003-add-due.migration.ts`, "export class C {}\n");
    git(repo, "add", "-A");
    put(member, `${DIR}/0004-backfill.migration.ts`, "export class D {}\n");
    put(member, "scratch/0005-ignored.migration.ts", "export class E {}\n");
    const paths = [
      `${DIR}/0001-create-invoices.migration.ts`,
      `${DIR}/0002-add-note.migration.ts`,
      `${DIR}/0003-add-due.migration.ts`,
      `${DIR}/0004-backfill.migration.ts`,
      "scratch/0005-ignored.migration.ts",
    ];
    expect(uncommittedFiles(member, paths)).toEqual([
      `${DIR}/0002-add-note.migration.ts`,
      `${DIR}/0003-add-due.migration.ts`,
      `${DIR}/0004-backfill.migration.ts`,
    ]);
  });

  it("asks nothing for no path", () => {
    expect(uncommittedFiles(folder(), [])).toEqual([]);
  });

  it("is undefined when git cannot say: no checkout, or a checkout with no commit yet", () => {
    const loose = folder();
    put(loose, `${DIR}/0001-create-invoices.migration.ts`, "export class A {}\n");
    expect(uncommittedFiles(loose, [`${DIR}/0001-create-invoices.migration.ts`])).toBeUndefined();

    const fresh = folder();
    put(fresh, `${DIR}/0001-create-invoices.migration.ts`, "export class A {}\n");
    git(fresh, "init", "-q");
    expect(uncommittedFiles(fresh, [`${DIR}/0001-create-invoices.migration.ts`])).toBeUndefined();
  });
});
