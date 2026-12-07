#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: `node tools/scripts/headless-setup-smoke.mjs --core <dir> --template <dir> --out <dir> [--tarballs <dir>]
 *          [--step-timeout <s>]` (STA-3624), the no-terminal smoke test of the two commands an agent's sandbox runs
 *          first: `stackra create` and `stackra agents setup`. It must run where there is no terminal (a container
 *          started without `-t`, a CI step) and fails at once when stdin or stdout is one. Every command it runs gets a
 *          standard input that stays open and never sends a byte, so a command that waits for an answer hangs until
 *          the step's time bound and fails as "waited for input"; and its output is searched for the marks a question
 *          leaves (`Cannot ask "…" without a terminal`, `[Y/n]`, `Do you want to continue?`), which fail the step
 *          too. `CI` is removed from the children's environment, so what keeps them quiet is the missing terminal
 *          alone. Steps, in order, each a pass or a named failure:
 *          `terminal` (no TTY here), `pack` (every publishable `@stackra/*` package of the built core, `pnpm pack`;
 *          skipped with `--tarballs`), `create-usage` (`create` with no folder exits 2 at once),
 *          `create-flags` (`create` with every question as a flag and no `--yes`, the machine check on: install,
 *          gen, type-check, test, first commit), `create-yes` (`create --yes --no-install --registry <url>`: the
 *          app's `.npmrc` maps the Stackra scopes to that URL), `agents-setup` (`stackra agents setup` for
 *          claude-code, opencode, cursor and codex in the first app: each tool's folder and seed files are there),
 *          `agents-check` (`stackra agents check` passes after it) and `agents-usage` (`agents setup` with no
 *          `--target` exits 2 and names the flag). It writes `headless-setup-smoke.json` and `.md` (one row per step)
 *          and each step's log under `<out>/logs/`.
 * Boundary: writes only under `--out`, which must be missing or empty (the caller builds core first: no CLI build is
 *           exit 2). Reads no secret and prints none. Runs in a container or on a CI runner, never a workstation
 *           (`create` installs). Exit 0 every step passed; 1 a step failed (the summary names it); 2 usage or setup.
 * Runtime: node
 * Governing contract: ADR 0515 (`stackra create`); ADR 0282 (decisions 9 and 10, as amended by STA-2941); ADR 0166
 *                     (CI policy); STA-1730 spec FR-023 (no prompt without a terminal); STA-3624.
 */
import { spawn } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { listPackages } from "./create-smoke.mjs";

/** The steps, in the order they run. */
export const STEPS = Object.freeze([
  "terminal",
  "pack",
  "create-usage",
  "create-flags",
  "create-yes",
  "agents-setup",
  "agents-check",
  "agents-usage",
]);

/** The tools `agents setup` is run for, each as its own `--target`. */
export const AGENT_TARGETS = Object.freeze(["claude-code", "opencode", "cursor", "codex"]);

/**
 * What each tool's setup leaves in the app: its folder and the seed files it needs. `opencode.json` is not listed:
 * setup keeps an app's own `opencode.jsonc` instead of writing one.
 */
export const AGENT_PATHS = Object.freeze([
  ".claude",
  ".opencode",
  ".opencode/plugins/guard/index.mjs",
  ".cursor",
  ".codex",
  ".codex/config.toml",
]);

/** The registry the `--yes` run names; never fetched (that run reads the starter from disk and installs nothing). */
export const PLACEHOLDER_REGISTRY = "https://registry.example.invalid/";

/** The marks a question leaves in a command's output. */
export const PROMPT_SIGNS = Object.freeze([
  /Cannot ask "[^"\n]*" without a terminal/,
  /\[(?:Y\/n|y\/N|y\/n|Y\/N)\]/,
  /\((?:Y\/n|y\/N|y\/n)\)/,
  /Do you want to continue\?/i,
  /Press (?:enter|any key)/i,
]);

/** How much of a child's output is kept in memory for a failure's tail. */
const KEEP_BYTES = 64 * 1024;

// oxlint-disable-next-line no-control-regex -- reason: matching the ANSI escape is the point of the pattern
const ANSI = /\u001B\[[0-9;?]*[ -/]*[@-~]/g;

/** The last lines of a command's output, colour codes removed, for a failure's reason. */
function tail(output, lines = 15) {
  return output.replaceAll(ANSI, "").trim().split("\n").slice(-lines).join("\n");
}

/** The first prompt mark in `output`, or undefined when it shows none. */
export function promptSign(output) {
  const text = output.replaceAll(ANSI, "");
  for (const sign of PROMPT_SIGNS) {
    const match = sign.exec(text);
    if (match !== null) return match[0];
  }
  return undefined;
}

/**
 * Why a finished command failed its step, or undefined when it did what was expected.
 *
 * @param result - the run: `code`, `output`, `timedOut`.
 * @param expected - the exit code the step expects.
 * @param line - the command line, for the reason.
 */
export function judgeRun(result, expected, line) {
  if (result.timedOut)
    return `${line} waited for input or hung: it was still running at the step's time bound, with stdin open and silent`;
  const sign = promptSign(result.output);
  if (sign !== undefined) return `${line} asked a question ("${sign}"): ${tail(result.output, 5)}`;
  if (result.code !== expected)
    return `${line} exited ${result.code}, expected ${expected}: ${tail(result.output)}`;
  return undefined;
}

/**
 * The children's environment: this one without `CI` (so only the missing terminal keeps them quiet), without colour,
 * and with a git identity so the first commit can be made in a fresh container.
 */
export function childEnv(env) {
  const out = {};
  for (const [key, value] of Object.entries(env))
    if (key !== "CI" && key !== "FORCE_COLOR" && value !== undefined) out[key] = value;
  return {
    ...out,
    NO_COLOR: "1",
    GIT_AUTHOR_NAME: "headless-smoke",
    GIT_AUTHOR_EMAIL: "headless-smoke@example.invalid",
    GIT_COMMITTER_NAME: "headless-smoke",
    GIT_COMMITTER_EMAIL: "headless-smoke@example.invalid",
  };
}

/** The options, or `{ error }` with a usage message. */
export function readOptions(argv) {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        core: { type: "string" },
        template: { type: "string" },
        out: { type: "string" },
        tarballs: { type: "string" },
        "step-timeout": { type: "string", default: "2400" },
      },
      strict: true,
    }));
  } catch (error) {
    return { error: error.message };
  }
  if (!values.core || !values.template || !values.out)
    return { error: "--core, --template and --out are required" };
  const stepTimeout = Number(values["step-timeout"]);
  if (!Number.isInteger(stepTimeout) || stepTimeout < 1)
    return { error: "--step-timeout is a whole number of seconds" };
  return {
    core: resolve(values.core),
    template: resolve(values.template),
    out: resolve(values.out),
    ...(values.tarballs === undefined ? {} : { tarballs: resolve(values.tarballs) }),
    stepTimeoutMs: stepTimeout * 1000,
  };
}

/**
 * Runs the smoke test.
 *
 * @param options - the read options (`readOptions`).
 * @param deps - the side effects: `tty` (`{ stdin, stdout }`, whether each is a terminal), `run` (a command to its
 *               end or its time bound: `{ code, output, timedOut }`), `exists` and `read` (files in the apps),
 *               `packages` (`listPackages`) and `log` (one progress line).
 * @returns the summary: `status` passed or failed, the `failed` step and its `reason`, and one row per step run.
 */
export async function runHeadlessSmoke(options, deps) {
  const steps = [];
  const cli = join(options.core, "packages", "developer", "cli", "dist", "stackra.mjs");
  const tarballs = options.tarballs ?? join(options.out, "tarballs");
  const flagsApp = join(options.out, "flags-app");
  const yesApp = join(options.out, "yes-app");
  const logOf = (name) => join(options.out, "logs", `${name}.log`);

  /** Runs one step: a reason it returns, or an error it throws, fails it; "skipped" skips it. */
  const step = async (name, body) => {
    const started = Date.now();
    let outcome;
    try {
      outcome = await body();
    } catch (error) {
      outcome = error instanceof Error ? error.message : String(error);
    }
    const status = outcome === "skipped" ? "skipped" : outcome === undefined ? "passed" : "failed";
    steps.push({
      name,
      status,
      ms: Date.now() - started,
      ...(status === "failed" ? { reason: outcome } : {}),
    });
    deps.log(`${status.toUpperCase()} ${name}${status === "failed" ? `: ${outcome}` : ""}`);
    return status !== "failed";
  };
  /** Runs a command and judges it: the expected exit code, no question asked, no wait on input. */
  const expect = async (name, command, args, cwd, code = 0) => {
    const result = await deps.run(command, args, {
      cwd,
      log: logOf(name),
      timeoutMs: options.stepTimeoutMs,
    });
    return { result, reason: judgeRun(result, code, `${command} ${args.join(" ")}`) };
  };
  const stackra = (args) => [cli, ...args];

  const chain = [
    [
      "terminal",
      () => {
        const tty = deps.tty();
        if (tty.stdin || tty.stdout)
          return `this smoke must run without a terminal (stdin ${tty.stdin ? "is" : "is not"} one, stdout ${tty.stdout ? "is" : "is not"}); start the container without -t`;
        return undefined;
      },
    ],
    [
      "pack",
      async () => {
        if (options.tarballs !== undefined) return "skipped";
        const packs = deps.packages(options.core);
        if (packs.length === 0) return `${options.core} has no publishable @stackra package`;
        for (const pack of packs) {
          const { reason } = await expect(
            "pack",
            "pnpm",
            ["pack", "--pack-destination", tarballs],
            pack.dir,
          );
          if (reason !== undefined) return `${pack.name}: ${reason}`;
        }
        return undefined;
      },
    ],
    [
      "create-usage",
      async () => {
        const { result, reason } = await expect(
          "create-usage",
          process.execPath,
          stackra(["create"]),
          options.out,
          2,
        );
        if (reason !== undefined) return reason;
        return result.output.includes("directory")
          ? undefined
          : `create with no folder did not name the missing <directory>: ${tail(result.output, 5)}`;
      },
    ],
    [
      "create-flags",
      async () =>
        (
          await expect(
            "create-flags",
            process.execPath,
            stackra([
              "create",
              "flags-app",
              "--name",
              "flags-app",
              "--scope",
              "@flags",
              "--edition",
              "free",
              "--pm",
              "pnpm",
              "--description",
              "Created by the headless setup smoke test",
              "--licence",
              "MIT",
              "--author",
              "Headless Smoke <headless-smoke@example.invalid>",
              "--repository",
              "headless-smoke",
              "--region",
              "eu",
              "--profile",
              "minimal",
              // The default target, named as a flag: this step proves create asks nothing, and a Workers-target
              // app from the template does not pass gen yet (STA-3678), which is not what this smoke test checks.
              "--target",
              "compose",
              "--starter",
              options.template,
              "--tarballs",
              tarballs,
            ]),
            options.out,
          )
        ).reason,
    ],
    [
      "create-yes",
      async () => {
        const { reason } = await expect(
          "create-yes",
          process.execPath,
          stackra([
            "create",
            "yes-app",
            "--yes",
            "--no-install",
            "--starter",
            options.template,
            "--registry",
            PLACEHOLDER_REGISTRY,
          ]),
          options.out,
        );
        if (reason !== undefined) return reason;
        const npmrc = join(yesApp, ".npmrc");
        if (!deps.exists(npmrc)) return "yes-app has no .npmrc";
        return deps.read(npmrc).includes(`@stackra:registry=${PLACEHOLDER_REGISTRY}`)
          ? undefined
          : `yes-app/.npmrc does not map @stackra to --registry ${PLACEHOLDER_REGISTRY}`;
      },
    ],
    [
      "agents-setup",
      async () => {
        const { reason } = await expect(
          "agents-setup",
          "pnpm",
          [
            "exec",
            "stackra",
            "agents",
            "setup",
            ...AGENT_TARGETS.flatMap((target) => ["--target", target]),
          ],
          flagsApp,
        );
        if (reason !== undefined) return reason;
        const missing = AGENT_PATHS.filter((path) => !deps.exists(join(flagsApp, path)));
        return missing.length === 0 ? undefined : `agents setup left out ${missing.join(", ")}`;
      },
    ],
    [
      "agents-check",
      async () =>
        (await expect("agents-check", "pnpm", ["exec", "stackra", "agents", "check"], flagsApp))
          .reason,
    ],
    [
      "agents-usage",
      async () => {
        const { result, reason } = await expect(
          "agents-usage",
          "pnpm",
          ["exec", "stackra", "agents", "setup"],
          flagsApp,
          2,
        );
        if (reason !== undefined) return reason;
        return result.output.includes("--target")
          ? undefined
          : `agents setup with no --target did not name the flag: ${tail(result.output, 5)}`;
      },
    ],
  ];

  let failed;
  for (const [name, body] of chain) {
    if (!(await step(name, body))) {
      failed = name;
      break;
    }
  }
  return {
    status: failed === undefined ? "passed" : "failed",
    ...(failed === undefined
      ? {}
      : { failed, reason: steps.find((row) => row.name === failed)?.reason }),
    steps,
  };
}

/** The summary as Markdown: a verdict heading and one row per step run. */
export function renderSummary(summary) {
  const head =
    summary.status === "passed"
      ? "Headless setup smoke test: passed"
      : `Headless setup smoke test: failed at \`${summary.failed}\``;
  const rows = summary.steps.map(
    (row) =>
      `| \`${row.name}\` | ${row.status} | ${(row.ms / 1000).toFixed(1)} s | ${(row.reason ?? "").replaceAll("|", "\\|").replaceAll("\n", " ")} |`,
  );
  return [
    `## ${head}`,
    "",
    "| Step | Result | Time | Reason |",
    "| --- | --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");
}

/** The real side effects. */
function nodeDeps() {
  return {
    tty: () => ({ stdin: process.stdin.isTTY === true, stdout: process.stdout.isTTY === true }),
    run: (command, args, { cwd, log, timeoutMs }) =>
      new Promise((done) => {
        // stdin is a pipe this script holds open and never writes to: a child that reads it waits, and the time
        // bound below turns that wait into a failure instead of a hung job.
        const child = spawn(command, args, {
          cwd,
          env: childEnv(process.env),
          stdio: ["pipe", "pipe", "pipe"],
        });
        let kept = "";
        const take = (chunk) => {
          const text = chunk.toString();
          appendFileSync(log, text);
          kept = (kept + text).slice(-KEEP_BYTES);
        };
        child.stdout.on("data", take);
        child.stderr.on("data", take);
        let timedOut = false;
        const timer = setTimeout(() => {
          timedOut = true;
          child.kill("SIGKILL");
        }, timeoutMs);
        child.on("error", (error) => {
          clearTimeout(timer);
          done({ code: 127, output: `${kept}${command}: ${error.message}\n`, timedOut });
        });
        child.on("close", (code) => {
          clearTimeout(timer);
          child.stdin.destroy();
          done({ code: code ?? 1, output: kept, timedOut });
        });
      }),
    exists: existsSync,
    read: (path) => readFileSync(path, "utf8"),
    packages: listPackages,
    log: (line) => console.log(line),
  };
}

/** Checks the setup, runs the smoke test and writes its summary; returns the exit code. */
async function main(argv) {
  const options = readOptions(argv);
  if (options.error !== undefined) {
    console.error(`headless-setup-smoke: ${options.error}`);
    console.error(
      "usage: headless-setup-smoke.mjs --core <dir> --template <dir> --out <dir> [--tarballs <dir>] [--step-timeout <s>]",
    );
    return 2;
  }
  const setup = [
    [
      !existsSync(join(options.core, "packages", "developer", "cli", "dist", "stackra.mjs")),
      `${options.core} has no built CLI (build core first)`,
    ],
    [
      !existsSync(join(options.template, "package.json")),
      `${options.template} is not a template checkout`,
    ],
    [
      existsSync(options.out) && readdirSync(options.out).length > 0,
      `${options.out} exists and is not empty`,
    ],
    [
      options.tarballs !== undefined && !existsSync(options.tarballs),
      `${options.tarballs} does not exist`,
    ],
  ].find(([bad]) => bad);
  if (setup !== undefined) {
    console.error(`headless-setup-smoke: ${setup[1]}`);
    return 2;
  }
  mkdirSync(join(options.out, "logs"), { recursive: true });
  const summary = await runHeadlessSmoke(options, nodeDeps());
  writeFileSync(
    join(options.out, "headless-setup-smoke.json"),
    `${JSON.stringify(summary, null, 2)}\n`,
  );
  writeFileSync(join(options.out, "headless-setup-smoke.md"), renderSummary(summary));
  console.log(renderSummary(summary));
  return summary.status === "passed" ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  process.exitCode = await main(process.argv.slice(2));
