/**
 * Stackra file contract:
 * Purpose: hold `merge-queue-guard.mjs` to its contract: a merge-queue group fails only when the changesets version
 *          commit shares it with another commit; the version PR alone and a group without it pass; the summary says
 *          to re-queue the version PR when it is the group's tip and to re-queue the other PR otherwise; a range git
 *          cannot read and a bad command line exit 2 (fail closed).
 * Boundary: builds throwaway git repositories under the OS temp directory; reads only
 *           `.github/workflows/runway-npm.yml` of this checkout, to keep the subject the guard matches in step with
 *           the commit message changesets/action is given; writes nothing here.
 * Runtime: node
 * Governing contract: ADR 0022 (tests live in tests folders); ADR 0182 (testing strategy); STA-3764.
 */
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  VERSION_SUBJECT,
  classify,
  queuePr,
  readRange,
  run,
  summary,
} from "../merge-queue-guard.mjs";

const scratch = mkdtempSync(join(tmpdir(), "merge-queue-guard-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

// A fixed identity and no user or system git config, so the test behaves the same on every machine.
const env = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@t",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@t",
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
};
const git = (cwd, ...args) => {
  const r = spawnSync("git", args, { cwd, env, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
};

/** A commit as `readRange` returns it. */
const commit = (subject, sha = "a".repeat(40)) => ({ sha, author: "t", subject });

let count = 0;
/**
 * A repository whose main has one commit, then the given subjects committed on top, oldest first.
 * @param {string[]} subjects
 * @returns {{ root: string, base: string, head: string }}
 */
function group(subjects) {
  const root = join(scratch, `r${(count += 1)}`);
  mkdirSync(root);
  git(root, "init", "-q", "-b", "main");
  writeFileSync(join(root, "file.txt"), "0\n");
  git(root, "add", ".");
  git(root, "commit", "-q", "-m", "chore: initial");
  const base = git(root, "rev-parse", "HEAD");
  subjects.forEach((subject, i) => {
    writeFileSync(join(root, "file.txt"), `${i + 1}\n`);
    git(root, "commit", "-q", "-am", subject);
  });
  return { root, base, head: git(root, "rev-parse", "HEAD") };
}

describe("the version commit's subject", () => {
  test("matches the commit message runway-npm.yml hands changesets/action", () => {
    const workflow = readFileSync(
      fileURLToPath(new URL("../../../.github/workflows/runway-npm.yml", import.meta.url)),
      "utf8",
    );
    assert.ok(
      workflow.includes(`commit-message: "${VERSION_SUBJECT}"`),
      "runway-npm.yml commit-message changed",
    );
  });
});

describe("classify", () => {
  test("a group without the version commit passes", () => {
    const r = classify([commit("feat(ui): a"), commit("fix(cli): b")]);
    assert.equal(r.verdict, "pass");
    assert.equal(r.version.length, 0);
  });

  test("the version commit alone passes", () => {
    const r = classify([commit(VERSION_SUBJECT)]);
    assert.equal(r.verdict, "pass");
    assert.equal(r.tipIsVersion, true);
  });

  test("the version commit with another commit is mixed, whichever comes first", () => {
    const behind = classify([commit("fix(cli): b"), commit(VERSION_SUBJECT)]);
    assert.equal(behind.verdict, "mixed");
    assert.equal(behind.tipIsVersion, false);
    const ahead = classify([commit(VERSION_SUBJECT), commit("fix(cli): b")]);
    assert.equal(ahead.verdict, "mixed");
    assert.equal(ahead.tipIsVersion, true);
  });

  test("the version commit between two other PRs' commits is mixed and not the tip", () => {
    const r = classify([commit("feat(ui): a"), commit(VERSION_SUBJECT), commit("fix(cli): b")]);
    assert.equal(r.verdict, "mixed");
    assert.equal(r.tipIsVersion, false);
    assert.equal(r.others.length, 2);
  });

  test("only the exact subject is the version commit", () => {
    const r = classify([
      commit(`${VERSION_SUBJECT} again`),
      commit("chore(release): deprecate 0.33.1"),
    ]);
    assert.equal(r.verdict, "pass");
    assert.equal(r.version.length, 0);
  });

  test("an empty range passes", () => {
    assert.equal(classify([]).verdict, "pass");
  });
});

describe("summary", () => {
  test("the version PR at the tip is told to wait for an empty queue", () => {
    const text = summary(classify([commit(VERSION_SUBJECT), commit("fix(cli): b")]), {
      queueRef: "gh-readonly-queue/main/pr-1668-0123abcd",
    });
    assert.match(text, /failed/);
    assert.match(text, /#1668 is the version PR/);
    assert.match(text, /re-queue the version PR when the queue is empty/i);
    assert.match(text, /fix\(cli\): b/);
  });

  test("a PR behind the version PR is told to wait for the release", () => {
    const text = summary(classify([commit("fix(cli): b"), commit(VERSION_SUBJECT)]), {
      queueRef: "gh-readonly-queue/main/pr-1700-0123abcd",
    });
    assert.match(text, /#1700 was queued behind the version PR/);
    assert.match(text, /re-queue this PR after the release merges/i);
  });

  test("a passing group says why", () => {
    assert.match(summary(classify([commit(VERSION_SUBJECT)])), /version PR is alone/);
    assert.match(summary(classify([commit("feat(ui): a")])), /holds no version PR/);
  });

  test("queuePr reads the PR number from the queue ref and nothing else", () => {
    assert.equal(queuePr("gh-readonly-queue/main/pr-42-0f0f0f"), "42");
    assert.equal(queuePr("main"), "");
    assert.equal(queuePr(undefined), "");
  });
});

describe("run on a git range", () => {
  test("lists the range newest first", () => {
    const { root, base, head } = group(["feat(ui): a", VERSION_SUBJECT]);
    assert.deepEqual(
      readRange(base, head, root).map((c) => c.subject),
      [VERSION_SUBJECT, "feat(ui): a"],
    );
  });

  test("a mixed group exits 1 and writes the step summary", () => {
    const { root, base, head } = group(["feat(ui): a", VERSION_SUBJECT]);
    const file = join(root, "summary.md");
    const code = run(["--base", base, "--head", head], {
      cwd: root,
      env: { GITHUB_STEP_SUMMARY: file },
    });
    assert.equal(code, 1);
    assert.match(readFileSync(file, "utf8"), /re-queue the version PR when the queue is empty/i);
  });

  test("the version PR alone and a normal group exit 0", () => {
    const alone = group([VERSION_SUBJECT]);
    assert.equal(
      run(["--base", alone.base, "--head", alone.head], { cwd: alone.root, env: {} }),
      0,
    );
    const normal = group(["feat(ui): a", "fix(cli): b"]);
    assert.equal(
      run(["--base", normal.base, "--head", normal.head], { cwd: normal.root, env: {} }),
      0,
    );
  });

  test("an unreadable range and a bad command line exit 2", () => {
    const { root, base } = group(["feat(ui): a"]);
    assert.equal(run(["--base", base, "--head", "f".repeat(40)], { cwd: root, env: {} }), 2);
    assert.equal(run(["--base", base], { cwd: root, env: {} }), 2);
    assert.equal(run(["--bogus", "x"], { cwd: root, env: {} }), 2);
  });
});
