#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: the lefthook commit-msg fixer that runs before commitlint (STA-3766). It repairs the commit-message traps
 *          that are safe to repair and names the ones that are not, so a commit is refused here, on the workstation,
 *          with the reason, instead of as a red Quality Gate after the push:
 *            - no `Refs: STA-<n>` footer: appended from the branch name (`figentra/sta-<n>-<slug>`), placed first in
 *              the trailer block when there is one (before `Co-Authored-By:`), else as its own paragraph;
 *            - `refs: sta-12` spelled in another case: rewritten to `Refs: STA-12` (the rule's regex is exact);
 *            - a subject that starts with a capitalised plain word ("Add the …"): its first letter lower-cased.
 *              commitlint refuses any upper-case subject start, so an acronym or a mixed-case word (API, GitHub)
 *              is left alone and named, because lower-casing one letter of it would change the word;
 *            - a header over 100 characters: named with its length (shortening it is the author's choice);
 *            - a body line that starts `word: ` with a line over 100 characters after it: named. commitlint's
 *              parser (conventional-commits-parser 7) ends the body at the first `token: value` line, so every
 *              line after it is footer, held to footer-max-line-length 100 (an error) instead of the body's 120
 *              (a warning). A `word:` line with only short lines after it passes commitlint and is left alone.
 * Boundary: rewrites only the message file git hands it ({1}); reads the branch from git. It never skips or weakens
 *          commitlint: the next commit-msg job runs commitlint on the repaired message, and the Quality Gate runs it
 *          again on the pull request.
 * Runtime: node (no dependencies, so it runs before `pnpm install` too).
 * Governing contract: ADR 0065 (Linear gate checked offline: rule 4, the `Refs:` footer; decision 5, branch names);
 *          the commitlint preset in packages/tooling/commitlint (header 100, subject case, `refs-issue-key`).
 * Owner: release-operations · Secrets: forbidden
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Runs git and returns its trimmed output (throws when git fails). */
const runGit = (args) => execFileSync("git", args, { encoding: "utf8" }).trim();

/** The longest header commitlint accepts (`header-max-length` in the preset). */
export const HEADER_MAX = 100;

/** A conventional header: type, optional scope, optional `!`, then `: ` and the subject. */
const HEADER_RE = /^([a-z]+)(\([^)]*\))?(!)?: (.*)$/;

/** Headers commitlint ignores by default (merge, revert and autosquash commits); the fixer leaves them alone too. */
const IGNORED_RE = /^(Merge |Revert "|fixup! |squash! |amend! |Initial commit$)/;

/** A git trailer line (`Token: value`, or `BREAKING CHANGE: …`), the shape the fixer treats as the trailer block. */
const TRAILER_RE = /^(?:[A-Za-z][\w-]*|BREAKING CHANGE): \S/;

/** conventional-commits-parser 7's footer token (getFooterTokenRegex without issue prefixes): the body ends here. */
const FOOTER_TOKEN_RE = /^(?:BREAKING CHANGE|[\w-]+):\s+.+/i;

/** The footer's line limit (`footer-max-line-length` in @commitlint/config-conventional, an error). */
export const FOOTER_LINE_MAX = 100;

/** The issue key in a branch name: Linear's `figentra/sta-<n>-<slug>` or `delegate/sta-<n>-…` (case-insensitive). */
const BRANCH_KEY_RE = /(?:^|\/)sta-(\d+)(?:-|$)/i;

/** A `Refs:` footer in any spelling of case, so a wrongly cased one is repaired instead of duplicated. */
const ANY_REFS_RE = /^refs:\s*sta-(\d+)\s*$/i;

/** The exact footer the `refs-issue-key` rule looks for. */
const GOOD_REFS_RE = /^Refs:\s*STA-\d+\b/;

/** The scissors line `git commit --verbose` writes; everything below it is dropped by git, never committed. */
const SCISSORS = "------------------------ >8 ------------------------";

/**
 * The issue key a branch name carries, or null.
 * @param {string | null | undefined} branch e.g. `figentra/sta-3766-git-hooks` or `refs/heads/figentra/sta-1-x`
 * @returns {string | null} e.g. `STA-3766`
 */
export function branchKey(branch) {
  const m = BRANCH_KEY_RE.exec(String(branch ?? "").replace(/^refs\/heads\//, ""));
  return m ? `STA-${m[1]}` : null;
}

/**
 * Lower-cases the subject's first letter when that is safe: the first word is a capitalised plain word
 * (`Add`, `Remove`), not an acronym (`API`, `CLI`) or a mixed-case name (`GitHub`, `TypeScript`).
 * @param {string} subject the header text after `type(scope): `
 * @returns {{ subject: string, fixed: boolean, problem: string | null }}
 */
export function fixSubjectCase(subject) {
  if (!/^[A-Z]/.test(subject)) return { subject, fixed: false, problem: null };
  const word = /^[A-Za-z]+/.exec(subject)?.[0] ?? "";
  if (/^[A-Z][a-z]+$/.test(word))
    return { subject: subject[0].toLowerCase() + subject.slice(1), fixed: true, problem: null };
  return {
    subject,
    fixed: false,
    problem:
      `the subject starts with the upper-case word "${word}", and commitlint refuses any upper-case start; ` +
      `reword it so it starts lower-case (for example "the ${word} …" or "add ${word} …")`,
  };
}

/**
 * Repairs a commit message. Pure: no git, no file system.
 * @param {string} raw the message file's text, comments and the scissors section included
 * @param {{ branch?: string | null }} [options] the branch the commit is made on
 * @returns {{ message: string, fixes: string[], problems: string[] }} the new text, what was repaired, and what the
 *          author must repair (commitlint will refuse the commit for each problem)
 */
export function fixMessage(raw, { branch = null } = {}) {
  const fixes = [];
  const problems = [];
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const all = raw.split(/\r?\n/);
  // The scissors section (git commit -v) is never committed: keep it byte for byte and work above it.
  const cut = all.findIndex((line) => line.startsWith("#") && line.includes(SCISSORS));
  const lines = cut === -1 ? all : all.slice(0, cut);
  const tail = cut === -1 ? [] : all.slice(cut);
  // Content lines are the non-comment ones; git strips `#` lines after this hook (the default cleanup).
  const content = (i) => !lines[i].startsWith("#");
  const headerAt = lines.findIndex((line, i) => content(i) && line.trim() !== "");
  if (headerAt === -1) return { message: raw, fixes, problems };
  const header = lines[headerAt];
  if (IGNORED_RE.test(header)) return { message: raw, fixes, problems };

  // 1. The subject's case.
  const parsed = HEADER_RE.exec(header);
  if (parsed) {
    const [, type, scope = "", bang = "", subject] = parsed;
    const cased = fixSubjectCase(subject);
    if (cased.fixed) {
      lines[headerAt] = `${type}${scope}${bang}: ${cased.subject}`;
      fixes.push(`lower-cased the subject's first letter ("${subject.split(" ")[0]}")`);
    }
    if (cased.problem) problems.push(cased.problem);
  }

  // 2. The header's length (after any case repair, which never changes it).
  if (lines[headerAt].length > HEADER_MAX)
    problems.push(
      `the header is ${lines[headerAt].length} characters; commitlint allows ${HEADER_MAX}. Shorten the subject ` +
        `and move the detail into the body`,
    );

  // 3. Wrongly cased `Refs:` lines.
  let hasRefs = false;
  for (let i = headerAt + 1; i < lines.length; i++) {
    if (!content(i)) continue;
    const m = ANY_REFS_RE.exec(lines[i].trim());
    if (m && !GOOD_REFS_RE.test(lines[i])) {
      fixes.push(`rewrote "${lines[i].trim()}" as "Refs: STA-${m[1]}"`);
      lines[i] = `Refs: STA-${m[1]}`;
    }
    if (GOOD_REFS_RE.test(lines[i])) hasRefs = true;
  }

  // The last content line, and the trailer block: the last paragraph, when every line of it is a trailer.
  let last = -1;
  for (let i = lines.length - 1; i > headerAt; i--)
    if (content(i) && lines[i].trim() !== "") {
      last = i;
      break;
    }
  let trailerStart = -1;
  if (last !== -1) {
    let i = last;
    while (i > headerAt && content(i) && lines[i].trim() !== "" && TRAILER_RE.test(lines[i])) i--;
    // A trailer block is a whole paragraph: the line above it is blank (or the header's blank line).
    if (i < last && (lines[i].trim() === "" || !content(i))) trailerStart = i + 1;
  }

  // 4. A `word: ` line in the body that turns a long line after it into an over-long footer line. The parser ends
  //    the body at its first footer-token line, so only the first one above the trailer block matters.
  const bodyEnd = trailerStart === -1 ? lines.length : trailerStart;
  for (let i = headerAt + 1; i < bodyEnd; i++) {
    if (!content(i) || !FOOTER_TOKEN_RE.test(lines[i])) continue;
    const long = lines.findIndex((line, j) => j > i && content(j) && line.length > FOOTER_LINE_MAX);
    if (long !== -1) {
      const token = lines[i].split(":")[0];
      problems.push(
        `body line ${i - headerAt + 1} starts with "${token}:", so commitlint reads it and everything after it as ` +
          `the footer, and line ${long - headerAt + 1} (${lines[long].length} characters) breaks the footer's ` +
          `${FOOTER_LINE_MAX}-character limit. Reword that line (for example "${token} -" or a full sentence) or ` +
          `wrap the long line`,
      );
    }
    break;
  }

  // 5. The `Refs:` footer from the branch.
  const key = branchKey(branch);
  if (!hasRefs && key) {
    if (trailerStart !== -1) {
      lines.splice(trailerStart, 0, `Refs: ${key}`);
    } else if (last === -1) {
      lines.splice(headerAt + 1, 0, "", `Refs: ${key}`);
    } else {
      lines.splice(last + 1, 0, "", `Refs: ${key}`);
    }
    fixes.push(`added "Refs: ${key}" from the branch name`);
  } else if (!hasRefs && parsed && ["feat", "fix", "refactor", "perf"].includes(parsed[1])) {
    problems.push(
      `a ${parsed[1]} commit needs a "Refs: STA-<n>" footer, and the branch "${branch ?? "(detached)"}" names no ` +
        `issue; add the footer, or commit on a figentra/sta-<n>-<slug> branch`,
    );
  }

  return { message: [...lines, ...tail].join(eol), fixes, problems };
}

/**
 * The branch the commit is made on: the checked-out branch, or during a rebase the branch being rebased.
 * @param {(args: string[]) => string} git runs git and returns its trimmed output (throws on failure)
 * @returns {string | null}
 */
export function currentBranch(git) {
  try {
    return git(["symbolic-ref", "--short", "-q", "HEAD"]) || null;
  } catch {
    // Detached HEAD: an interactive or plain rebase keeps the branch's name in rebase-merge or rebase-apply.
    for (const dir of ["rebase-merge", "rebase-apply"]) {
      try {
        const file = git(["rev-parse", "--git-path", `${dir}/head-name`]);
        if (existsSync(file))
          return readFileSync(file, "utf8")
            .trim()
            .replace(/^refs\/heads\//, "");
      } catch {
        // no such rebase state; try the next one
      }
    }
    return null;
  }
}

/**
 * The hook: repairs the message file in place, prints what it repaired, and exits 1 when a problem remains so the
 * commit stops with the reason before commitlint repeats it in its own words.
 * @param {string[]} argv `[messageFile]`
 * @returns {number} the exit code
 */
export function main(argv, { log = console.log, report = console.error } = {}) {
  const file = argv[0];
  if (!file || !existsSync(file)) {
    report("commit-msg fixer: no message file given; commitlint still checks the message");
    return 0;
  }
  const raw = readFileSync(file, "utf8");
  const { message, fixes, problems } = fixMessage(raw, { branch: currentBranch(runGit) });
  if (message !== raw) writeFileSync(file, message);
  for (const fix of fixes) log(`commit-msg: ${fix}`);
  for (const problem of problems) report(`commit-msg: ${problem}`);
  if (problems.length > 0)
    report(
      "commit-msg: the commit was not made; your message is kept in .git/COMMIT_EDITMSG (git commit -e -F " +
        '"$(git rev-parse --git-path COMMIT_EDITMSG)" reopens it)',
    );
  return problems.length > 0 ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exit(main(process.argv.slice(2)));
