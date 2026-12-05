/**
 * Stackra file contract:
 * Purpose: `COMMITS_PHASE`, `stackra check`'s commit-message lint: commitlint, with the repository's own config
 *          (`.commitlintrc.yaml`, usually `@stackra/commitlint-config`), over the pull request title and the commits
 *          of the change. The title becomes the squash-merge subject, so it obeys the same rules. Was the `commits`
 *          check of the template's `.github/scripts/preview-gate.mjs`; the lefthook `commit-msg` hook still lints
 *          each commit as it is made, and this phase lints them again in CI, where a hook can be skipped.
 *          Where the range and title come from, in this order:
 *          - CI sets `STACKRA_COMMITS_FROM` and `STACKRA_COMMITS_TO` (the pull request's base and head commits) and
 *            `STACKRA_PR_TITLE`; the generated workflow passes them through the environment, so the title never
 *            reaches a shell;
 *          - in CI without them (a push, a merge-queue group) there is no pull request: the phase is skipped;
 *          - on a developer machine, `--ci` included, the range is `<--base>..HEAD`, else `origin/main..HEAD`, and there
 *            is no title;
 *            without that ref (a fresh app with no remote) the phase is skipped.
 *          A branch a bot writes (`renovate/…`, `changeset-release/…`, from `STACKRA_PR_BRANCH`) is skipped: the bot
 *          writes its own messages.
 * Boundary: starts `git rev-parse` and commitlint through `runCaptured`; the title goes to commitlint in a temporary
 *           file (`--edit`), removed afterwards. One finding per problem commitlint prints (`✖` an error, `⚠` a
 *           warning), named after the message it is about. Skipped when commitlint is not installed (fails closed in
 *           CI, like every phase).
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); the Conventional Commits rule of AGENTS.md; the CI/CD ownership design of
 *                     2026-12-04 (STA-3278, answer 6: lint the commits and the title in CI as well as in the hook).
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Finding } from "@stackra/repo-checks/node";

import { NOT_INSTALLED_OUTCOME } from "#node/constants/not-installed-outcome.constant";
import { exitFinding } from "#node/functions/exit-finding.function";
import { isCi } from "#node/functions/is-ci.function";
import { runCaptured } from "#node/functions/run-captured.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import type { CheckPhase } from "#node/types/check-phase.type";
import type { ToolOutput } from "#node/types/tool-output.type";

/** Branches whose title and commits a bot writes; their messages are not the author's to fix. */
const BOT_BRANCH = /^(?:renovate|changeset-release)\//;

/** commitlint's line naming the message it checks: `⧗   input: feat: add x`. */
const INPUT = /^⧗\s+input:\s?(.*)$/;

/** commitlint's line for one problem: `✖   subject may not be empty [subject-empty]` (or `⚠` for a warning). */
const PROBLEM = /^([✖⚠])\s+(.+?)\s+\[([\w-]+)\]$/;

/**
 * The findings of one commitlint run: one per problem line, each naming the message (its first line) it is about.
 *
 * @param phase - the phase the findings belong to (passed in, so this helper needs nothing declared after it).
 * @param output - what commitlint printed.
 * @param what - what was linted (`pull request title`, `commits a..b`), for a run that failed without a problem line.
 */
function problems(
  phase: Pick<CheckPhase, "name" | "tool" | "adr">,
  output: ToolOutput,
  what: string,
): Finding[] {
  let input = what;
  const findings: Finding[] = [];
  for (const line of `${output.stdout}\n${output.stderr}`.split("\n").map((row) => row.trim())) {
    const named = INPUT.exec(line);
    if (named) {
      input = named[1] ?? what;
      continue;
    }
    const problem = PROBLEM.exec(line);
    if (problem === null) continue;
    const [, mark, message = "", rule = "commitlint"] = problem;
    findings.push(
      toolFinding(phase, {
        rule,
        message: `${what}: "${input}": ${message}`,
        severity: mark === "⚠" ? "warning" : "error",
      }),
    );
  }
  // A failed run that printed no problem line (a config that does not load) still fails the phase.
  if (output.code !== 0 && !findings.some((finding) => finding.severity === "error"))
    findings.push(exitFinding(phase, output));
  return findings;
}

/** The `commits` phase. */
export const COMMITS_PHASE: CheckPhase = {
  name: "commits",
  tool: "commitlint",
  adr: null,
  async run({ root, base, ci }) {
    const env = process.env;
    const branch = env["STACKRA_PR_BRANCH"] ?? "";
    if (BOT_BRANCH.test(branch))
      return { findings: [], skipped: `bot branch ${branch} writes its own messages` };
    const from = env["STACKRA_COMMITS_FROM"] ?? "";
    const to = env["STACKRA_COMMITS_TO"] ?? "";
    let range: { readonly from: string; readonly to: string };
    if (from !== "") range = { from, to: to === "" ? "HEAD" : to };
    // A CI service without a pull request (a push, a merge-queue group) has no range to lint. `--ci` on a laptop sets
    // `ci` too, but there the branch's own range is known, so only a real CI environment skips.
    else if (ci && isCi()) return { findings: [], skipped: "not a pull request" };
    else {
      // A terminal run lints what the branch adds on top of its base, when that base is known here.
      const ref = base ?? "origin/main";
      const known = await runCaptured("git", ["rev-parse", "--verify", "--quiet", ref], root);
      if (known === undefined) return NOT_INSTALLED_OUTCOME;
      if (known.code !== 0) return { findings: [], skipped: `no ${ref} to compare with` };
      range = { from: ref, to: "HEAD" };
    }

    const findings: Finding[] = [];
    const title = env["STACKRA_PR_TITLE"] ?? "";
    if (title !== "") {
      // commitlint reads the title from a file, so no shell or stdin ever sees it.
      const folder = mkdtempSync(join(tmpdir(), "stackra-commits-"));
      try {
        const file = join(folder, "TITLE");
        writeFileSync(file, `${title}\n`);
        const output = await runCaptured("commitlint", ["--edit", file], root);
        if (output === undefined) return NOT_INSTALLED_OUTCOME;
        findings.push(...problems(COMMITS_PHASE, output, "pull request title"));
      } finally {
        rmSync(folder, { recursive: true, force: true });
      }
    }
    const output = await runCaptured("commitlint", ["--from", range.from, "--to", range.to], root);
    if (output === undefined) return NOT_INSTALLED_OUTCOME;
    findings.push(...problems(COMMITS_PHASE, output, `commits ${range.from}..${range.to}`));
    return { findings };
  },
};
