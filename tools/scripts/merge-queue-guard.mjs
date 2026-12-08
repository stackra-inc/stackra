#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: keep the changesets version PR alone in a merge-queue group (STA-3764). The core merge queue (ruleset
 *   `main-protection`) builds and merges up to ten pull requests together. The version PR's release notes are the
 *   changesets pending when it was written, so any other PR that lands in the same group ships its code in that
 *   release without a line in its notes. The Quality Gate runs this on every `merge_group` event: it lists the
 *   commits in `<base>..<head>` (the group's `base_sha` and `head_sha`) and fails when the range holds the version
 *   commit together with any other commit. A group with no version commit, or with nothing but the version commit,
 *   passes.
 * Signal: the version commit is the one whose subject is exactly `chore(release): version packages`, the
 *   `commit-message` runway-npm.yml hands changesets/action. changesets/action rewrites `changeset-release/main` as
 *   that one commit on every push to main, and the queue rebases (merge method REBASE), so the version PR adds exactly
 *   that commit to a group, with its subject kept. Every other commit in the range came from another PR. The subject
 *   is matched, not the author: a renamed bot identity must not let a mixed group through. A commit added to the
 *   version branch by hand also counts as "another PR"; land such a fix as its own PR first (as #1403 did).
 * Message: when the group's tip commit is the version commit, the version PR is this queue entry and other PRs are
 *   ahead of it, so the summary says to re-queue the version PR when the queue is empty. Otherwise this entry is
 *   another PR queued behind the version PR, and the summary says to re-queue it after the release merges.
 * Usage: `node tools/scripts/merge-queue-guard.mjs --base <sha> --head <sha> [--queue-ref <merge_group.head_ref>]`.
 *   The queue ref (`gh-readonly-queue/main/pr-<n>-<sha>`) only names the PR in the summary. The summary is appended
 *   to `$GITHUB_STEP_SUMMARY` when that is set, and always printed.
 * Boundary: reads git in the current directory and writes only the step summary file; no network, no token.
 * Runtime: node (no dependencies, so the gate runs it before install)
 * Governing contract: ADR 0013 (release notes come from changesets); ADR 0166 CI3 (merge queue); STA-3376; STA-3764.
 * Exit: 0 pass, 1 the version commit shares the group with other commits, 2 usage or a git error (fails closed).
 */
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The changesets version commit's subject, as runway-npm.yml's `commit-message` sets it. Keep the two in step. */
export const VERSION_SUBJECT = "chore(release): version packages";

/**
 * @typedef {{ sha: string, author: string, subject: string }} Commit
 * @typedef {{ verdict: "pass" | "mixed", version: Commit[], others: Commit[], tipIsVersion: boolean }} Result
 */

/**
 * Whether a commit is the changesets version commit.
 * @param {Commit} c
 * @returns {boolean}
 */
const isVersion = (c) => c.subject === VERSION_SUBJECT;

/**
 * One commit as a Markdown list line for the summary.
 * @param {Commit} c
 * @returns {string}
 */
const line = (c) => `- \`${c.sha.slice(0, 9)}\` ${c.subject} (${c.author})`;

/**
 * Decide whether a group's commits keep the version PR alone.
 * @param {Commit[]} commits the range's commits, newest first (git log order)
 * @returns {Result} `mixed` only when the version commit and at least one other commit are both present
 */
export function classify(commits) {
  const version = commits.filter(isVersion);
  const others = commits.filter((c) => !isVersion(c));
  return {
    verdict: version.length > 0 && others.length > 0 ? "mixed" : "pass",
    version,
    others,
    // git log lists newest first, so commits[0] is the group's tip: the last PR in this queue entry.
    tipIsVersion: commits.length > 0 && isVersion(commits[0]),
  };
}

/**
 * The PR number in a merge-queue ref (`gh-readonly-queue/main/pr-<n>-<sha>`), or "" when the ref has none.
 * @param {string | undefined} ref
 * @returns {string}
 */
export function queuePr(ref) {
  return /\/pr-(\d+)-[0-9a-f]+$/.exec(ref ?? "")?.[1] ?? "";
}

/**
 * The Markdown step summary for a result.
 * @param {Result} result from `classify`
 * @param {{ queueRef?: string }} [options] the group's head ref, to name the PR this entry belongs to
 * @returns {string}
 */
export function summary(result, { queueRef } = {}) {
  const pr = queuePr(queueRef);
  const entry = pr ? `#${pr}` : "this queue entry";
  if (result.verdict === "pass") {
    const why =
      result.version.length > 0
        ? "The version PR is alone in this merge-queue group."
        : "This merge-queue group holds no version PR.";
    return `## Merge-queue guard: passed\n\n${why}\n`;
  }
  const action = result.tipIsVersion
    ? `${entry} is the version PR, and other PRs were queued ahead of it. Re-queue the version PR when the queue is ` +
      "empty, so it merges alone."
    : `${entry} was queued behind the version PR. Re-queue this PR after the release merges (if the version PR has ` +
      "already left the queue, re-queue it now).";
  return [
    "## Merge-queue guard: failed",
    "",
    "The changesets version PR (`chore(release): version packages`) is in this merge-queue group together with " +
      "other pull requests. Its release notes list only the changesets it consumed, so the other PRs' code would " +
      "ship in this release without being in its notes. The version PR must merge alone (STA-3764).",
    "",
    `**What to do:** ${action}`,
    "",
    "Version commit:",
    ...result.version.map(line),
    "",
    "Commits from other pull requests:",
    ...result.others.map(line),
    "",
  ].join("\n");
}

/**
 * List the commits in `<base>..<head>`, newest first.
 * @param {string} base
 * @param {string} head
 * @param {string} [cwd]
 * @returns {Commit[]}
 * @throws {Error} when git cannot list the range (a missing commit, not a repository)
 */
export function readRange(base, head, cwd = process.cwd()) {
  // Unit separator between fields, record separator between commits: a subject never holds either.
  const r = spawnSync("git", ["log", "--format=%H%x1f%an%x1f%s%x1e", `${base}..${head}`], {
    cwd,
    encoding: "utf8",
  });
  if (r.status !== 0) throw new Error(`git log ${base}..${head} failed: ${r.stderr.trim()}`);
  return r.stdout
    .split("\x1e")
    .map((record) => record.trim())
    .filter(Boolean)
    .map((record) => {
      const [sha, author, subject] = record.split("\x1f");
      return { sha, author, subject };
    });
}

/**
 * Parse `--name value` pairs.
 * @param {string[]} argv
 * @returns {Record<string, string>}
 * @throws {Error} on an unknown flag or a flag with no value
 */
function parseArgs(argv) {
  const known = new Set(["--base", "--head", "--queue-ref"]);
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (!known.has(flag) || value === undefined)
      throw new Error(`unknown flag or missing value: ${flag}`);
    out[flag.slice(2)] = value;
  }
  return out;
}

/**
 * Run the guard.
 * @param {string[]} argv the arguments after the script
 * @param {{ cwd?: string, env?: NodeJS.ProcessEnv }} [context]
 * @returns {number} the exit code (see the file contract)
 */
export function run(argv, { cwd = process.cwd(), env = process.env } = {}) {
  let args;
  try {
    args = parseArgs(argv);
    if (!args.base || !args.head) throw new Error("--base and --head are required");
  } catch (error) {
    console.error(`merge-queue-guard: ${error.message}`);
    console.error("usage: merge-queue-guard.mjs --base <sha> --head <sha> [--queue-ref <ref>]");
    return 2;
  }
  let commits;
  try {
    commits = readRange(args.base, args.head, cwd);
  } catch (error) {
    // Fail closed: a group the guard cannot read must not merge unchecked.
    console.error(`merge-queue-guard: ${error.message}`);
    return 2;
  }
  const result = classify(commits);
  const text = summary(result, { queueRef: args["queue-ref"] });
  console.log(text);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${text}\n`);
  return result.verdict === "mixed" ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  process.exitCode = run(process.argv.slice(2));
