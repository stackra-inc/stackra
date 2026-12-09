#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: the test-tier reach check (STA-3937, ADR 0182 amendment 2026-12-09): every workspace member that defines a
 *          `test:int` or `test:coverage` script is run by an automatic workflow. Before it, both tiers ran only from
 *          `pnpm verify:box` on a box or the dispatch-only testbed fallback, so nothing noticed when no lane ran them.
 *          `node tools/scripts/test-tier-reach.mjs` prints each member a tier never reaches and exits 1; the
 *          `pnpm validate` test (tools/scripts/__tests__/test-tier-reach.test.mjs) runs the same check.
 * Boundary: reads pnpm-workspace.yaml, each member's package.json, the root package.json and
 *           .github/workflows/*.yml; writes nothing. Automatic means a workflow triggered by `schedule`, `push`,
 *           `pull_request`, `pull_request_target` or `merge_group`, or a local workflow such a workflow's job calls
 *           (`uses: ./.github/workflows/<file>`), at any depth. A step reaches a tier through `turbo run <task>` (with
 *           its `--filter`s) or a root script that runs it (`pnpm test:int`, `pnpm verify:box`, followed through
 *           nested root scripts, extra arguments passed on). A `--affected` run reaches nothing: it runs only what a
 *           change touched. A filter this reader cannot evaluate (`...`, `[ref]`, `{dir}`) is refused, never guessed.
 * Runtime: node
 * Governing contract: ADR 0182 (testing strategy v2, amendment 2026-12-09); ADR 0166 (CI policy); STA-3937.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

/** The tiers whose scripts must be reached; the unit tier has its own workflow (unit-tests.yml). */
export const TIERS = ["test:int", "test:coverage"];

/** The events that run a workflow without a person starting it. */
const AUTOMATIC_EVENTS = ["schedule", "push", "pull_request", "pull_request_target", "merge_group"];

/** A job calling a workflow of this repository. */
const LOCAL_CALL = /^\.\/(\.github\/workflows\/[^@\s]+)$/;

/**
 * The workspace members: every folder a `packages:` glob of pnpm-workspace.yaml names that holds a package.json.
 * Only `*` segments are expanded (the globs this repository uses); a `!` entry removes its matches.
 *
 * @param root - the repository root.
 * @returns each member's repository-relative folder, name and scripts, sorted by folder.
 */
export function listMembers(root) {
  const workspace = parse(readFileSync(join(root, "pnpm-workspace.yaml"), "utf8")) ?? {};
  const globs = Array.isArray(workspace.packages) ? workspace.packages : [];
  /** Expands one glob's segments under `base` into existing folders. */
  const expand = (base, segments) => {
    if (segments.length === 0) return [base];
    const [head, ...rest] = segments;
    const here = base ? join(root, base) : root;
    if (head !== "*") return existsSync(join(here, head)) ? expand(join(base, head), rest) : [];
    return readdirSync(here, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
      .flatMap((entry) => expand(join(base, entry.name), rest));
  };
  const dirs = new Set();
  for (const glob of globs.filter((g) => !String(g).startsWith("!")))
    for (const dir of expand("", String(glob).split("/"))) dirs.add(dir);
  for (const glob of globs.filter((g) => String(g).startsWith("!")))
    for (const dir of expand("", String(glob).slice(1).split("/"))) dirs.delete(dir);
  return [...dirs]
    .filter((dir) => existsSync(join(root, dir, "package.json")))
    .toSorted()
    .map((dir) => {
      const manifest = JSON.parse(readFileSync(join(root, dir, "package.json"), "utf8"));
      return { dir, name: String(manifest.name ?? dir), scripts: manifest.scripts ?? {} };
    });
}

/**
 * Splits a shell `run:` body into its simple commands: one per line (a trailing `\` joins lines), then at `&&`,
 * `||`, `;` and `|`. Quotes are kept on the words; comments are dropped.
 *
 * @param text - the shell text.
 * @returns each command, trimmed and non-empty.
 */
export function splitCommands(text) {
  return String(text)
    .replaceAll("\\\n", " ")
    .split("\n")
    .map((line) => line.replace(/(^|\s)#.*$/, ""))
    .flatMap((line) => line.split(/&&|\|\||;|\|/))
    .map((command) => command.trim())
    .filter(Boolean);
}

/** A word with its outer quotes removed. */
const unquote = (word) => word.replace(/^(['"])(.*)\1$/, "$2");

/**
 * The turbo runs one command makes, following root scripts: `turbo run a b --filter=x` (bare, through `pnpm exec`,
 * `pnpm turbo` or `npx`), or `pnpm [run] <root script> [args]`, whose body is read the same way with `args` appended
 * to each turbo run in it.
 *
 * @param command - one simple command.
 * @param rootScripts - the root package.json scripts.
 * @param seen - the root scripts already being expanded (a loop stops there).
 * @returns each turbo run as its tasks, filters and whether it is `--affected`.
 */
export function turboRuns(command, rootScripts, seen = new Set()) {
  const words = command.split(/\s+/).filter(Boolean).map(unquote);
  const at = words.findIndex(
    (word, index) => /(^|\/)turbo$/.test(word) && words[index + 1] === "run",
  );
  if (at >= 0) {
    const tasks = [];
    const filters = [];
    let affected = false;
    const rest = words.slice(at + 2);
    for (let index = 0; index < rest.length; index += 1) {
      const word = rest[index];
      if (word === "--affected" || word.includes("--affected")) affected = true;
      else if (word.startsWith("--filter=")) filters.push(unquote(word.slice("--filter=".length)));
      else if (word === "--filter" || word === "-F") filters.push(unquote(rest[++index] ?? ""));
      else if (!word.startsWith("-") && filters.length === 0 && !word.includes("$"))
        tasks.push(word);
    }
    return [{ tasks, filters, affected }];
  }
  if (words[0] !== "pnpm") return [];
  const script = words[1] === "run" ? words[2] : words[1];
  const args = words.slice(words[1] === "run" ? 3 : 2).filter((word) => word !== "--");
  if (!script || !(script in rootScripts) || seen.has(script)) return [];
  const inner = new Set(seen).add(script);
  return splitCommands(rootScripts[script]).flatMap((part) =>
    turboRuns(args.length > 0 ? `${part} ${args.join(" ")}` : part, rootScripts, inner),
  );
}

/** A turbo `--filter` glob as a regular expression over a folder or a name. */
function globRegExp(glob) {
  // `**` becomes `.*` and `*` one segment: split at `**` so the two never touch each other's output.
  const source = glob
    .split("**")
    .map((part) => part.replaceAll(/[.+^$()|\\]/g, "\\$&").replaceAll("*", "[^/]*"))
    .join(".*");
  return new RegExp(`^${source}$`);
}

/**
 * Whether one turbo filter selects `member`: `./<path glob>` by folder, otherwise by package name (globs allowed).
 *
 * @param filter - the filter without a leading `!`.
 * @param member - the member's folder and name.
 * @returns whether it matches.
 * @throws Error on a filter this reader cannot evaluate (dependency `...`, `[ref]` or `{dir}` syntax).
 */
export function filterSelects(filter, member) {
  if (/\.\.\.|\[|\{/.test(filter))
    throw new Error(
      `cannot evaluate the turbo filter \`${filter}\`; name the members by folder or name`,
    );
  if (filter.startsWith("./")) {
    const path = filter.slice(2).replace(/\/$/, "");
    return globRegExp(path).test(member.dir) || globRegExp(`${path}/**`).test(member.dir);
  }
  return globRegExp(filter).test(member.name);
}

/**
 * Whether a turbo run selects `member`: no positive filter means every member, else any positive one matches; then no
 * `!` filter may match.
 *
 * @param filters - the run's filters.
 * @param member - the member's folder and name.
 * @returns whether the run includes it.
 */
export function runSelects(filters, member) {
  const positive = filters.filter((f) => !f.startsWith("!"));
  const negative = filters.filter((f) => f.startsWith("!")).map((f) => f.slice(1));
  const included = positive.length === 0 || positive.some((f) => filterSelects(f, member));
  return included && !negative.some((f) => filterSelects(f, member));
}

/** A workflow's jobs as `[id, job]` pairs; none when it has no `jobs:` map. */
const jobsOf = (doc) =>
  doc && typeof doc.jobs === "object" && doc.jobs !== null ? Object.entries(doc.jobs) : [];

/** Whether a workflow's `on:` holds an automatic event. */
function isAutomatic(on) {
  if (typeof on === "string") return AUTOMATIC_EVENTS.includes(on);
  if (Array.isArray(on)) return on.some((event) => isAutomatic(event));
  return on !== null && typeof on === "object" && AUTOMATIC_EVENTS.some((event) => event in on);
}

/**
 * The turbo runs of every automatic workflow: those with an automatic trigger, and the local workflows their jobs
 * call, at any depth.
 *
 * @param workflows - each workflow's repository path (`.github/workflows/<file>`) and text.
 * @param rootScripts - the root package.json scripts.
 * @returns each turbo run with the workflow and job it comes from.
 */
export function automaticRuns(workflows, rootScripts) {
  const docs = new Map();
  for (const [path, text] of workflows) {
    const doc = parse(text);
    if (doc && typeof doc === "object") docs.set(path, doc);
  }
  const automatic = new Set(
    [...docs].filter(([, doc]) => isAutomatic(doc.on ?? doc[true])).map(([path]) => path),
  );
  // Callees of automatic workflows are automatic too, at any depth: a Set visits the entries added while it is
  // being iterated, so one pass follows every call chain.
  for (const path of automatic)
    for (const [, job] of jobsOf(docs.get(path))) {
      const called = LOCAL_CALL.exec(String(job?.uses ?? ""))?.[1];
      if (called && docs.has(called)) automatic.add(called);
    }
  const runs = [];
  for (const path of [...automatic].toSorted())
    for (const [job, body] of jobsOf(docs.get(path)))
      for (const step of Array.isArray(body?.steps) ? body.steps : [])
        for (const command of splitCommands(step?.run ?? ""))
          for (const run of turboRuns(command, rootScripts))
            runs.push({ ...run, workflow: path, job });
  return runs;
}

/**
 * The findings: each member whose `test:int` or `test:coverage` no automatic workflow runs.
 *
 * @param root - the repository root.
 * @returns one line per unreached member and tier, empty when every one is reached.
 */
export function findUnreached(root) {
  const rootScripts = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts ?? {};
  const folder = join(root, ".github", "workflows");
  const workflows = readdirSync(folder)
    .filter((file) => /\.ya?ml$/.test(file))
    .map((file) => [`.github/workflows/${file}`, readFileSync(join(folder, file), "utf8")]);
  const runs = automaticRuns(workflows, rootScripts).filter((run) => !run.affected);
  const findings = [];
  for (const member of listMembers(root))
    for (const tier of TIERS) {
      if (!(tier in member.scripts)) continue;
      const reached = runs.some(
        (run) => run.tasks.includes(tier) && runSelects(run.filters, member),
      );
      if (!reached)
        findings.push(
          `${member.dir} (${member.name}) defines \`${tier}\` but no automatic workflow runs it; add the member to ` +
            `a filter of nightly-tests.yml or drop the script (STA-3937)`,
        );
    }
  return findings;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = fileURLToPath(new URL("../..", import.meta.url));
  const findings = findUnreached(root);
  for (const line of findings) console.error(line);
  if (findings.length > 0) process.exit(1);
  console.log(`test-tier reach: every ${TIERS.join(" and ")} script runs in an automatic workflow`);
}
