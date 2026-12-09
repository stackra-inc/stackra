/**
 * Stackra file contract:
 * Purpose: unit tests of `readLastModified` (STA-3788): a committed file takes the date of its last commit (the newest
 *          of several), an uncommitted file its modification time, a missing file no date, and a folder outside any
 *          repository falls back to modification times.
 * Boundary: test only; makes a throwaway git repository under a temporary folder (commits dated through the
 *           environment, never the user's identity).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0301 (decision 3); STA-3788.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { readLastModified } from "#node/functions/read-last-modified.function";

/** Runs git in `cwd` with a fixed identity and commit date. */
const git = (cwd: string, date: string, ...args: string[]): void => {
  execFileSync("git", args, {
    cwd,
    stdio: "ignore",
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_DATE: date,
    },
  });
};

describe("readLastModified", () => {
  it("dates a committed file by its last commit and an uncommitted one by its file time", () => {
    const root = mkdtempSync(join(tmpdir(), "last-modified-"));
    git(root, "2026-01-01T00:00:00Z", "init", "-q");
    writeFileSync(join(root, "a.mdx"), "one");
    git(root, "2026-01-01T00:00:00Z", "add", "a.mdx");
    git(root, "2026-01-01T00:00:00Z", "commit", "-q", "-m", "one");
    writeFileSync(join(root, "a.mdx"), "two");
    git(root, "2026-02-03T04:05:06Z", "commit", "-q", "-am", "two");
    writeFileSync(join(root, "b.mdx"), "new");
    utimesSync(
      join(root, "b.mdx"),
      new Date("2026-03-01T00:00:00Z"),
      new Date("2026-03-01T00:00:00Z"),
    );
    expect(
      readLastModified(root, [
        { key: "docs/a.mdx", path: join(root, "a.mdx") },
        { key: "docs/b.mdx", path: join(root, "b.mdx") },
        { key: "docs/gone.mdx", path: join(root, "gone.mdx") },
      ]),
    ).toEqual({
      "docs/a.mdx": "2026-02-03T04:05:06.000Z",
      "docs/b.mdx": "2026-03-01T00:00:00.000Z",
    });
  });

  it("falls back to file times outside a repository", () => {
    const root = mkdtempSync(join(tmpdir(), "last-modified-"));
    writeFileSync(join(root, "c.mdx"), "c");
    utimesSync(
      join(root, "c.mdx"),
      new Date("2026-04-01T00:00:00Z"),
      new Date("2026-04-01T00:00:00Z"),
    );
    expect(readLastModified(root, [{ key: "docs/c.mdx", path: join(root, "c.mdx") }])).toEqual({
      "docs/c.mdx": "2026-04-01T00:00:00.000Z",
    });
  });
});
