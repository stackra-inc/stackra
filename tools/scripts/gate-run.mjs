#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: `pnpm verify:ci` (STA-3938, ADR 0166 amendment 2026-12-09): runs the Quality Gate's own steps, read from
 *          `.github/workflows/ci.yml`, in order, on this checkout. ci.yml stays the one gate definition: `pnpm verify`
 *          ran tests but none of the gate's OSV scan, workflow lint, gen drift, HTTP contract, Squawk, env-name and
 *          secrets steps, so a branch green on `verify` could still fail the gate. Runs the `dependency-scan` and
 *          `gate` jobs as a manual run (`workflow_dispatch`) on the whole tree: each `run:` step whose `if:` holds,
 *          with its `env:`, under `bash -eo pipefail` as GitHub runs it, inside `mise exec <the job's mise
 *          install_args>` (the toolchain step's own list). `GITHUB_OUTPUT`, `GITHUB_ENV`, `GITHUB_PATH` and
 *          `GITHUB_STEP_SUMMARY` work as on a runner, so a step's outputs reach the next (`steps.range.outputs.base`).
 *          Without mise on PATH, steps run with the tools PATH holds, with one warning.
 *          Without mise on PATH, steps run with the tools PATH holds, with one warning.
 * Boundary: `uses:` steps are not run: checkout (this checkout is the input), the mise action (emulated by
 *           `mise exec`), and the sops decrypts (no vault login on a box; turbo then uses its local cache and the
 *           public-content guard checks without its private policy, as on a fork). Steps whose `if:` is false on a
 *           manual run (the merge-queue guard; the Linear key and changeset checks, which read a pull request's
 *           title, branch and commits) are skipped with that reason. An `if:` or `${{ }}` this reader cannot evaluate
 *           is refused, never guessed: tools/scripts/__tests__/gate-run.test.mjs plans ci.yml in `pnpm validate`, so a
 *           new gate step the runner cannot read fails there first. `--list` prints the plan and runs nothing;
 *           `--only <step name>` (repeatable) runs just those steps. Never pushes, never reads a secret.
 * Runtime: node
 * Governing contract: ADR 0166 (CI policy, amendment 2026-12-09); ADR 0019; ADR 0027 (toolchains from mise.toml);
 *                     STA-3938.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

/** The jobs of ci.yml that make the gate, in the order they run here: the OSV job, then the Quality Gate. */
export const GATE_JOBS = ["dependency-scan", "gate"];

/** The event a local run stands for: a manual run of the whole tree, as the nightly and Actions > Run workflow. */
export const LOCAL_EVENT = "workflow_dispatch";

/** Every `${{ … }}` expression in a string. */
const EXPRESSION = /\$\{\{\s*([\s\S]*?)\s*\}\}/g;

/** GitHub's truthiness for the values this reader produces: empty strings and `false` are falsy. */
const truthy = (value) => value !== "" && value !== false;

/**
 * Evaluates one GitHub expression as a manual run on this checkout sees it. Reads: `github.event_name`, `github.token`
 * (GH_TOKEN or empty), `github.event.*`, `github.head_ref` and `vars.*` (all empty: no pull request and no repository
 * variables here), `steps.<id>.outputs.<name>`, string literals, `true`/`false`, and `==`, `!=`, `&&`, `||`, `!`
 * and parentheses. Anything else throws.
 *
 * @param source - the expression without its `${{ }}`.
 * @param outputs - the outputs of the steps run so far, by step id.
 * @returns the value: a string, or a boolean for a comparison or logic.
 * @throws Error on syntax or a context this reader does not model.
 */
export function evaluate(source, outputs = {}) {
  const tokens = [];
  const lexer =
    /\s*(?:('(?:[^']|'')*')|(==|!=|&&|\|\||!|\(|\))|([A-Za-z_][\w-]*(?:\.[\w-]+|\.\*)*))/y;
  for (lexer.lastIndex = 0; lexer.lastIndex < source.length;) {
    const start = lexer.lastIndex;
    const match = lexer.exec(source);
    if (!match || match.index !== start) {
      if (/^\s*$/.test(source.slice(start))) break;
      throw new Error(`cannot read the expression \`${source}\` at \`${source.slice(start)}\``);
    }
    if (match[1] !== undefined) tokens.push({ value: match[1].slice(1, -1).replaceAll("''", "'") });
    else if (match[2] !== undefined) tokens.push({ op: match[2] });
    else tokens.push({ value: lookup(match[3], outputs, source) });
  }
  let at = 0;
  const peek = () => tokens[at];
  /** primary := literal | name | '(' or ')' | '!' primary */
  const primary = () => {
    const token = tokens[at++];
    if (!token) throw new Error(`the expression \`${source}\` ends early`);
    if (token.op === "!") return !truthy(primary());
    if (token.op === "(") {
      const value = or();
      if (tokens[at++]?.op !== ")") throw new Error(`unbalanced parentheses in \`${source}\``);
      return value;
    }
    if (token.op) throw new Error(`unexpected \`${token.op}\` in \`${source}\``);
    return token.value;
  };
  const comparison = () => {
    let left = primary();
    while (peek()?.op === "==" || peek()?.op === "!=") {
      const op = tokens[at++].op;
      const right = primary();
      left = op === "==" ? String(left) === String(right) : String(left) !== String(right);
    }
    return left;
  };
  // GitHub's && and || return an operand, not a boolean, as JavaScript's do.
  const and = () => {
    let left = comparison();
    while (peek()?.op === "&&") {
      at += 1;
      const right = comparison();
      left = truthy(left) ? right : left;
    }
    return left;
  };
  function or() {
    let left = and();
    while (peek()?.op === "||") {
      at += 1;
      const right = and();
      left = truthy(left) ? left : right;
    }
    return left;
  }
  const value = or();
  if (at !== tokens.length) throw new Error(`cannot read the expression \`${source}\``);
  return value;
}

/** The value of one context name on a manual run here, or a refusal for a context this reader does not model. */
function lookup(name, outputs, source) {
  if (name === "true") return true;
  if (name === "false") return false;
  if (name === "github.event_name") return LOCAL_EVENT;
  if (name === "github.token") return process.env.GH_TOKEN ?? "";
  if (name === "github.head_ref" || name.startsWith("github.event.") || name.startsWith("vars."))
    return "";
  const step = /^steps\.([\w-]+)\.outputs\.([\w-]+)$/.exec(name);
  if (step) return outputs[step[1]]?.[step[2]] ?? "";
  throw new Error(
    `cannot evaluate \`${name}\` in \`${source}\` on a local run; model it in gate-run.mjs`,
  );
}

/**
 * Substitutes every `${{ }}` in a string, as the runner does before a step starts.
 *
 * @param text - an `env:` value, `if:` or `run:` body.
 * @param outputs - the step outputs so far.
 * @returns the text with each expression replaced by its value.
 */
export function interpolate(text, outputs = {}) {
  return String(text).replaceAll(EXPRESSION, (_, source) => {
    const value = evaluate(source, outputs);
    return typeof value === "boolean" ? String(value) : value;
  });
}

/**
 * Whether a step's `if:` holds: absent is true; a bare expression or a `${{ }}` one is evaluated.
 *
 * @param condition - the step's `if:` value.
 * @param outputs - the step outputs so far.
 * @returns whether the step runs.
 */
export function holds(condition, outputs = {}) {
  if (condition === undefined || condition === null) return true;
  if (typeof condition === "boolean") return condition;
  const text = String(condition).trim();
  const inner = /^\$\{\{([\s\S]*)\}\}$/.exec(text)?.[1] ?? text;
  return truthy(evaluate(inner, outputs));
}

/** The tools a job's `jdx/mise-action` step installs (`install_args`), for `mise exec`. */
function miseTools(job) {
  const step = (job.steps ?? []).find((s) => String(s.uses ?? "").startsWith("jdx/mise-action@"));
  return String(step?.with?.install_args ?? "")
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * The plan of a local gate run: each step of the gate jobs with what happens to it.
 *
 * @param workflowText - ci.yml's text.
 * @returns one entry per step: job, name, `run` or `skip` with the reason, and the job's mise tools.
 * @throws Error when a gate job is missing or a step's `if:` cannot be read.
 */
export function plan(workflowText) {
  const doc = parse(workflowText);
  const entries = [];
  for (const id of GATE_JOBS) {
    const job = doc?.jobs?.[id];
    if (!job) throw new Error(`ci.yml has no \`${id}\` job; update GATE_JOBS in gate-run.mjs`);
    const tools = miseTools(job);
    for (const [index, step] of (job.steps ?? []).entries()) {
      const name = String(step.name ?? step.uses ?? `step ${index + 1}`);
      const base = { job: id, name, id: step.id, tools };
      if (step.uses) {
        entries.push({ ...base, action: "skip", reason: `an action (${step.uses.split("@")[0]})` });
      } else if (!holds(step.if, {})) {
        entries.push({
          ...base,
          action: "skip",
          reason: `\`if: ${step.if}\` is false on a manual run`,
        });
      } else {
        // Read every expression of a step that will run now, so an unreadable one fails the plan, not a late step.
        for (const value of [step.run, ...Object.values(step.env ?? {})])
          interpolate(value ?? "", {});
        entries.push({ ...base, action: "run", step });
      }
    }
  }
  return entries;
}

/** Reads a `GITHUB_ENV`/`GITHUB_OUTPUT` file: `NAME=value` lines and `NAME<<DELIMITER` blocks. */
export function readCommandFile(text) {
  const values = {};
  const lines = String(text).split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const heredoc = /^([^=<]+)<<(.+)$/.exec(line);
    if (heredoc) {
      const body = [];
      for (index += 1; index < lines.length && lines[index] !== heredoc[2]; index += 1)
        body.push(lines[index]);
      values[heredoc[1]] = body.join("\n");
    } else if (line.includes("=")) {
      values[line.slice(0, line.indexOf("="))] = line.slice(line.indexOf("=") + 1);
    }
  }
  return values;
}

/**
 * Runs the plan's `run` steps in order and stops at the first failure, as a job does.
 *
 * @param entries - the plan.
 * @param options - `only`: step names to run (others skip); `cwd`: the checkout.
 * @returns the exit code: 0 when every run step passed.
 */
function execute(entries, { only, cwd }) {
  const temp = mkdtempSync(join(tmpdir(), "gate-run-"));
  const outputs = {};
  const env = {
    ...process.env,
    CI: process.env.CI ?? "",
    RUNNER_TEMP: temp,
    GITHUB_WORKSPACE: cwd,
  };
  const extraPath = [];
  // mise is how the gate gets its toolchain; without it (a box with the tools already on PATH) each step runs with
  // what PATH holds, and the run says so once, since the versions may differ from mise.toml's pins.
  const hasMise = !spawnSync("mise", ["--version"], { stdio: "ignore" }).error;
  if (!hasMise)
    console.warn(
      "gate-run: mise is not on PATH; steps run with the tools on PATH, not mise.toml's pins",
    );
  try {
    for (const entry of entries) {
      if (entry.action !== "run" || (only.length > 0 && !only.includes(entry.name))) continue;
      console.log(`\n▶ ${entry.job} › ${entry.name}`);
      const files = Object.fromEntries(
        ["GITHUB_OUTPUT", "GITHUB_ENV", "GITHUB_PATH", "GITHUB_STEP_SUMMARY"].map((key) => {
          const file = join(temp, `${key.toLowerCase()}-${Date.now()}`);
          writeFileSync(file, "");
          return [key, file];
        }),
      );
      // An entry whose value is empty here (a pull request's SHA, `github.token` without GH_TOKEN) is left unset
      // rather than set to "": a tool such as zizmor reads an empty GH_TOKEN as a bad token, and the gate's scripts
      // read these names with `${X:-}` defaults.
      const stepEnv = Object.fromEntries(
        Object.entries(entry.step.env ?? {})
          .map(([key, value]) => [key, interpolate(value, outputs)])
          .filter(([, value]) => value !== ""),
      );
      const script = join(temp, "step.sh");
      writeFileSync(script, interpolate(entry.step.run, outputs));
      const path = [...extraPath, env.PATH ?? ""].join(delimiter);
      const command = ["bash", "--noprofile", "--norc", "-eo", "pipefail", script];
      const argv =
        hasMise && entry.tools.length > 0
          ? ["mise", "exec", ...entry.tools, "--", ...command]
          : command;
      const result = spawnSync(argv[0], argv.slice(1), {
        cwd,
        stdio: "inherit",
        env: { ...env, ...stepEnv, ...files, PATH: path },
      });
      if (result.error) {
        console.error(`✗ ${entry.name}: ${result.error.message}`);
        return 1;
      }
      if (result.status !== 0) {
        console.error(`✗ ${entry.job} › ${entry.name} failed (exit ${result.status})`);
        return result.status ?? 1;
      }
      if (entry.id) outputs[entry.id] = readCommandFile(readFileSync(files.GITHUB_OUTPUT, "utf8"));
      Object.assign(env, readCommandFile(readFileSync(files.GITHUB_ENV, "utf8")));
      extraPath.unshift(
        ...readFileSync(files.GITHUB_PATH, "utf8").split("\n").filter(Boolean).toReversed(),
      );
    }
    return 0;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = fileURLToPath(new URL("../..", import.meta.url));
  const args = process.argv.slice(2);
  const only = args.flatMap((arg, index) => (args[index - 1] === "--only" ? [arg] : []));
  const entries = plan(readFileSync(join(root, ".github/workflows/ci.yml"), "utf8"));
  const unknown = only.filter((name) => !entries.some((entry) => entry.name === name));
  if (unknown.length > 0) {
    console.error(
      `gate-run: no gate step named ${unknown.map((n) => `"${n}"`).join(", ")} (see --list)`,
    );
    process.exit(2);
  }
  if (args.includes("--list")) {
    for (const entry of entries)
      console.log(
        `${entry.action === "run" ? "run " : "skip"}  ${entry.job} › ${entry.name}${entry.reason ? `  (${entry.reason})` : ""}`,
      );
    process.exit(0);
  }
  process.exit(execute(entries, { only, cwd: root }));
}
