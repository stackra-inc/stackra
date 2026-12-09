/**
 * Stackra file contract:
 * Purpose: `checkBotLockfileCommit(workflows)`, the `bot-lockfile-commit` rule (STA-3975 SEC-09). A workflow that
 *          runs with a write credential on a pull request's output (triggered by `workflow_run` or
 *          `pull_request_target`) and commits or pushes (`git commit`, `git push`) must never commit a lockfile: a
 *          bot commit of pnpm-lock.yaml carries resolved tarball URLs and integrity hashes that the pull request's
 *          code produced, under the bot's name, where a reviewer reads them as trusted. So in such a workflow a step's
 *          `run` script may name a lockfile (pnpm-lock.yaml, package-lock.json, npm-shrinkwrap.json, yarn.lock,
 *          bun.lock, bun.lockb) only on a comment line or on a line that refuses it (`::error`); an allow-list entry,
 *          a `git add` or a path filter that names one is a finding. Regen (push) is the workflow this guards: it
 *          refuses a patch with a lockfile and fails when Regen flags the lockfile stale.
 * Boundary: pure over `[path, text]` pairs of `.github/workflows/*.yml`; a file that does not parse is skipped (the
 *           YAML check reports it). A text heuristic over `run` scripts, not a shell parser: it catches the allow-list
 *           regression this rule exists for, not every way a script could stage a file.
 * Runtime: node
 * Governing contract: ADR 0019 (supply chain); STA-3975 (SEC-09 of the 9 December 2026 security audit).
 */
import { parse } from "yaml";

type Node = { readonly [key: string]: unknown };

/** The triggers that run a workflow in the base repository's context on a pull request's output. */
const PRIVILEGED_TRIGGERS = ["workflow_run", "pull_request_target"] as const;

/** A lockfile name as it appears in a script (a regex alternation, with its dots escaped). */
const LOCKFILE =
  /(?:pnpm-lock\.yaml|package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|bun\.lockb?)|pnpm-lock\\\.yaml|package-lock\\\.json|yarn\\\.lock/;

/** A step that writes to git: a commit or a push. */
const WRITES = /\bgit\b[^\n]*\b(?:commit|push)\b/;

const isNode = (value: unknown): value is Node => typeof value === "object" && value !== null;

/** The trigger names of a workflow's `on:` (a string, a list or a map). */
const triggersOf = (on: unknown): string[] => {
  if (typeof on === "string") return [on];
  if (Array.isArray(on)) return on.filter((t): t is string => typeof t === "string");
  return isNode(on) ? Object.keys(on) : [];
};

/** Every step `run` script of every job, with the job name. */
const scriptsOf = (jobs: Node): [job: string, script: string][] =>
  Object.entries(jobs).flatMap(([name, job]) => {
    if (!isNode(job) || !Array.isArray(job["steps"])) return [];
    return job["steps"]
      .filter(isNode)
      .map((step) => step["run"])
      .filter((run): run is string => typeof run === "string")
      .map((run): [string, string] => [name, run]);
  });

/**
 * The findings of privileged workflows that could commit a lockfile.
 *
 * @param workflows - each workflow's repository path and text.
 * @returns one message per offending script line, naming the workflow, the job and the fix.
 * @example
 * checkBotLockfileCommit([[".github/workflows/regen-push.yml", text]]); // [] when no allow-list names a lockfile
 */
export function checkBotLockfileCommit(
  workflows: readonly (readonly [path: string, text: string])[],
): string[] {
  const out: string[] = [];
  for (const [path, text] of workflows) {
    let doc: unknown;
    try {
      doc = parse(text);
    } catch {
      continue;
    }
    if (!isNode(doc) || !isNode(doc["jobs"])) continue;
    // YAML 1.1 reads a bare `on:` key as boolean true; the `yaml` package (1.2) keeps "on", but accept both.
    const on = doc["on"] ?? (doc as Record<string, unknown>)["true"];
    if (!triggersOf(on).some((t) => (PRIVILEGED_TRIGGERS as readonly string[]).includes(t)))
      continue;
    const scripts = scriptsOf(doc["jobs"]);
    if (!scripts.some(([, script]) => WRITES.test(script))) continue;
    for (const [job, script] of scripts)
      for (const line of script.split("\n")) {
        const trimmed = line.trim();
        if (trimmed.startsWith("#") || trimmed.includes("::error")) continue;
        if (LOCKFILE.test(trimmed))
          out.push(
            `${path}: job \`${job}\` names a lockfile in a workflow that commits a pull request's output with a write credential (\`${trimmed.slice(0, 80)}\`); the bot must never commit a lockfile, so refuse it instead (STA-3975 SEC-09)`,
          );
      }
  }
  return out;
}
