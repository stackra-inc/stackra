/**
 * Stackra file contract:
 * Purpose: unit tests of `CreateCommand` on the console: its steps run through the process port as tasks, gen's summary
 *          is drawn as a tree, and a failed step stops the run and shows the tail of its output; the repository starts
 *          before the install, so the app has its git hooks after `create` (A27); the app's own formatter runs over
 *          what `create` wrote (A13); the package questions answer from flags, from prompts, or from their defaults in a
 *          run with no terminal (A22); the next steps are the app's own scripts and name no engine (A33); the launch
 *          files are rendered from the app's own runway (A24); an app whose effective config leaves a Stackra scope
 *          unmapped or on a public registry is refused before the install, with the `.npmrc` line to add (ADR 0453);
 *          `--region` or the region question places the root runway in the app's own region, the starter's own region
 *          (`--yes`, `--region me` or the question's default) is written on staging and production so the app passes
 *          the region check, and a name that is no region is refused before anything is written (STA-2896); a root
 *          runway with staging and production still commented out (the minimal profile) is not asked about, and a
 *          `--region` for it is warned about, not reported as placed (STA-3462, R6); a starter with an `.agents/`
 *          source gets its agent links and passes `stackra agents check` as created (STA-3462, R5);
 *          a first commit git refuses for want of a user identity is named as that, with the two `git config`
 *          commands in the next steps, never as the hooks' refusal (STA-3462);
 *          the app's `.npmrc` names the registry it fetched from (STA-2897), and the scope check judges the mapping
 *          against `--registry` when one is given (STA-3624); and the package README documents the
 *          command and every one of its options. A `--profile` that is not minimal, internal or full is a usage error
 *          before the starter is fetched (F-09, STA-3462). `--surfaces` (or its question in a terminal) writes the
 *          chosen surfaces' root runway entries, the console line package and the mobile app's starter assets; a run
 *          with no terminal and no flag keeps the profile's surfaces and says which; an unknown surface is a usage
 *          error before anything is written (STA-3662).
 * Boundary: test only; the starter is a stub, the folder a temporary one and every child process scripted.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0515 (enforcement); STA-1952 spec User Story 1; STA-1966;
 *                     STA-2794; STA-2877 plan items A27, A13, A22, A33 and A24; ADR 0453 (decisions 4 and 10;
 *                     STA-2900); ADR 0524 (amendment 2026-11-27, STA-2896); STA-3462 (F-08: the licence is
 *                     `--licence`, `--license` its alias, and the two disagreeing are a usage error).
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { syncAgents } from "@stackra/agents/node";
import { readCommand } from "@stackra/console";
import { MemoryProcessRunnerDriver, runCommandForTest } from "@stackra/console/testing";
import { checkEnvironmentRegion, type RootRunway } from "@stackra/runway";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";
import { parse } from "yaml";

import { CreateCommand } from "#node/commands/create.command";

const encoder = new TextEncoder();

/** Files a test adds to the stub starter, by path; cleared before each test. */
const extra = vi.hoisted(() => new Map<string, string>());

vi.mock("#node/create/functions/read-starter.function", () => ({
  readStarter: () =>
    new Map<string, Uint8Array>([
      [
        "stackra.starter.yaml",
        encoder.encode("version: 1\nrename: []\nprofiles:\n  minimal:\n    include: ['*']\n"),
      ],
      ["package.json", encoder.encode('{"name":"acme"}')],
      ...[...extra].map(([path, body]): [string, Uint8Array] => [path, encoder.encode(body)]),
    ]),
}));

/**
 * The scripted runner, plus what git and lefthook leave on disk: `git init` makes `.git/hooks` with a sample, and
 * `hookLine` writes a hook only when `.git` already exists, as lefthook's install does.
 */
class HookingProcessRunner extends MemoryProcessRunnerDriver {
  constructor(private readonly hookLine: string) {
    super();
  }

  override async run(
    command: string,
    args: readonly string[],
    options: Parameters<MemoryProcessRunnerDriver["run"]>[2],
  ) {
    const result = await super.run(command, args, options);
    const line = [command, ...args].join(" ");
    const hooks = join(options.cwd, ".git", "hooks");
    if (line === "git init -q") {
      mkdirSync(hooks, { recursive: true });
      writeFileSync(join(hooks, "pre-commit.sample"), "");
    }
    if (line === this.hookLine && existsSync(join(options.cwd, ".git")))
      for (const hook of ["pre-commit", "commit-msg", "pre-push"])
        writeFileSync(join(hooks, hook), "#!/bin/sh\n");
    return result;
  }
}

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-create-"));
  extra.clear();
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const argv = ["create", "app", "--starter", "starter", "--yes", "--no-doctor"];

/** The Stackra registry, as `pnpm config get --json` prints it. */
const ORIGIN = '"https://npm.figentra.com/"\n';

/** The public npm registry, as `pnpm config get --json` prints it. */
const NPMJS = '"https://registry.npmjs.org/"\n';

/** The three config reads `create` makes after `git init` and before it installs (ADR 0453). */
const CONFIG = [
  "pnpm config get registry --json",
  "pnpm config get @stackra:registry --json",
  "pnpm config get @stackra-pro:registry --json",
];

/** `runner` with its config reads answering `scoped` for both Stackra scopes and npmjs as the default registry. */
const mapped = <T extends MemoryProcessRunnerDriver>(runner: T, scoped = ORIGIN): T =>
  runner
    .on(CONFIG[0] ?? "", { output: NPMJS })
    .on(CONFIG[1] ?? "", { output: scoped })
    .on(CONFIG[2] ?? "", { output: scoped });

/** A runner for an app with a lefthook config, where `hookLine` is the step that writes the hooks. */
const hooking = (hookLine: string) =>
  mapped(new HookingProcessRunner(hookLine))
    .on("git init -q")
    .on("pnpm install")
    .on("pnpm exec lefthook install")
    .on("pnpm exec stackra gen")
    .on("pnpm run typecheck")
    .on("pnpm run test")
    .on("git add -A")
    .on("git commit -q -m chore: create the app with stackra create");

/** The hooks in the created app's repository, git's samples left out. */
const hooksOf = () =>
  readdirSync(join(root, "app", ".git", "hooks"))
    .filter((file) => !file.endsWith(".sample"))
    .sort();

/** The created app's root package.json. */
const manifestOf = () =>
  JSON.parse(readFileSync(join(root, "app", "package.json"), "utf8")) as Record<string, unknown>;

/** Only the files: no install, no repository, no doctor. */
const filesOnly = [
  "create",
  "app",
  "--starter",
  "starter",
  "--no-doctor",
  "--no-install",
  "--no-git",
];

/** A starter root runway that places staging and production in the `me` region (STA-2896). */
const STARTER_RUNWAY =
  "product:\n  key: acme\nregions:\n  me:\n    cloud: aws\n    location: me-central-1\nenvironments:\n  staging:\n    regions: [me]\n  production:\n    regions: [me]\n";

/** The created app's root runway. */
const runwayOf = () => readFileSync(join(root, "app", "runway.yaml"), "utf8");

/**
 * The region findings of the created app's root runway (`runway validate`); the stub starter's runway holds only
 * what the check reads.
 */
const regionIssuesOf = () => checkEnvironmentRegion(parse(runwayOf()) as RootRunway);

/** The answers to the name, scope, edition and package manager questions, as flags. */
const answered = ["--name", "app", "--scope", "@app", "--edition", "free", "--pm", "pnpm"];

describe("CreateCommand", () => {
  it("runs install, gen, type-check and tests as process steps and draws gen's files as a tree", async () => {
    const process = mapped(new MemoryProcessRunnerDriver())
      .on("git init -q")
      .on("pnpm install")
      .on("pnpm exec stackra gen", {
        output:
          "wrote services/example/stackra.manifest.json\nwrote services/example/.stackra/gen/wiring.ts\n",
      })
      .on("pnpm run typecheck")
      .on("pnpm run test")
      .on("git add -A")
      .on("git commit -q -m chore: create the app with stackra create");
    const result = await runCommandForTest([CreateCommand], argv, { process, cwd: root });
    expect(result.exitCode).toBe(0);
    expect(process.calls.map((call) => call.line)).toEqual([
      "git init -q",
      ...CONFIG,
      "pnpm install",
      "pnpm exec stackra gen",
      "pnpm run typecheck",
      "pnpm run test",
      "git add -A",
      "git commit -q -m chore: create the app with stackra create",
    ]);
    expect(process.calls[0]?.cwd).toBe(join(root, "app"));
    expect(result.stdout).toContain("stackra gen wrote 2 files");
    expect(result.stdout).toContain("services/example");
    expect(result.stdout).toContain("the contract");
  });

  it("writes the registry it fetched from (STACKRA_REGISTRY here) into the app's .npmrc", async () => {
    vi.stubEnv("STACKRA_REGISTRY", "http://localhost:8787");
    try {
      const result = await runCommandForTest(
        [CreateCommand],
        [...argv, "--no-install", "--no-git"],
        { process: new MemoryProcessRunnerDriver(), cwd: root },
      );
      expect(result.exitCode).toBe(0);
      expect(readFileSync(join(root, "app", ".npmrc"), "utf8")).toBe(
        "@stackra:registry=http://localhost:8787/\n@stackra-pro:registry=http://localhost:8787/\n",
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("stops at a failed step and shows the tail of its output", async () => {
    const process = mapped(new MemoryProcessRunnerDriver())
      .on("git init -q")
      .on("pnpm install")
      .on("pnpm exec stackra gen", { code: 1, output: "gen exploded: no such member\n" });
    const result = await runCommandForTest([CreateCommand], argv, { process, cwd: root });
    expect(result.exitCode).toBe(1);
    expect(`${result.stdout}${result.stderr}`).toContain("gen exploded: no such member");
    expect(process.calls.map((call) => call.line)).toEqual([
      "git init -q",
      ...CONFIG,
      "pnpm install",
      "pnpm exec stackra gen",
    ]);
  });

  it("formats what it and gen wrote with the app's own format script before the first commit (A13, L21, L2)", async () => {
    extra.set(
      "package.json",
      '{"name":"acme","scripts":{"format":"oxfmt --write .","format:check":"oxfmt --check ."}}',
    );
    const process = mapped(new MemoryProcessRunnerDriver())
      .on("git init -q")
      .on("pnpm install")
      .on("pnpm exec stackra gen")
      .on("pnpm run format")
      .on("pnpm run typecheck")
      .on("pnpm run test")
      .on("git add -A")
      .on("git commit -q -m chore: create the app with stackra create");
    const result = await runCommandForTest([CreateCommand], argv, { process, cwd: root });
    expect(result.exitCode).toBe(0);
    expect(process.calls.map((call) => call.line)).toEqual([
      "git init -q",
      ...CONFIG,
      "pnpm install",
      "pnpm exec stackra gen",
      "pnpm run format",
      "pnpm run typecheck",
      "pnpm run test",
      "git add -A",
      "git commit -q -m chore: create the app with stackra create",
    ]);
    // Without the install there is no formatter yet, so the next steps name it.
    const bare = await runCommandForTest([CreateCommand], [...argv, "--no-install", "--no-git"], {
      process: new MemoryProcessRunnerDriver(),
      cwd: join(root, "bare"),
    });
    expect(bare.exitCode).toBe(0);
    expect(bare.stdout).toMatch(/pnpm install[\s\S]*pnpm exec stackra gen[\s\S]*pnpm run format/);
  });

  it("only warns when the format step fails, and names it in the next steps (L1)", async () => {
    extra.set("package.json", '{"name":"acme","scripts":{"format":"oxfmt --write ."}}');
    const process = mapped(new MemoryProcessRunnerDriver())
      .on("git init -q")
      .on("pnpm install")
      .on("pnpm exec stackra gen")
      .on("pnpm run format", { code: 2, output: "oxfmt: cannot read .oxfmtrc.jsonc\n" })
      .on("pnpm run typecheck")
      .on("pnpm run test")
      .on("git add -A")
      .on("git commit -q -m chore: create the app with stackra create");
    const result = await runCommandForTest([CreateCommand], argv, { process, cwd: root });
    expect(result.exitCode).toBe(0);
    expect(process.calls.at(-1)?.line).toBe(
      "git commit -q -m chore: create the app with stackra create",
    );
    expect(`${result.stdout}${result.stderr}`).toContain("the files are not formatted");
    expect(result.stdout).toMatch(/Next[\s\S]*pnpm run format/);
  });

  /**
   * STA-3476: typecheck and test alone reported green while the app's own `pnpm verify` failed on files the profile
   * wrote, so an app with a `validate` script runs it after the tests, before the first commit.
   */
  it("runs the app's own validate script after the tests when it has one (STA-3476)", async () => {
    extra.set("package.json", '{"name":"acme","scripts":{"validate":"stackra validate"}}');
    const process = mapped(new MemoryProcessRunnerDriver())
      .on("git init -q")
      .on("pnpm install")
      .on("pnpm exec stackra gen")
      .on("pnpm run typecheck")
      .on("pnpm run test")
      .on("pnpm run validate")
      .on("git add -A")
      .on("git commit -q -m chore: create the app with stackra create");
    const result = await runCommandForTest([CreateCommand], argv, { process, cwd: root });
    expect(result.exitCode).toBe(0);
    expect(process.calls.map((call) => call.line).slice(-4)).toEqual([
      "pnpm run test",
      "pnpm run validate",
      "git add -A",
      "git commit -q -m chore: create the app with stackra create",
    ]);
  });

  /**
   * A finding of the app's own checks is a warning, not a stop: the app builds and runs, so the folder is still
   * committed, but the run shows the finding and the next steps name the script to run again.
   */
  it("warns, names validate in the next steps and still commits when the app's own validate fails (STA-3476)", async () => {
    extra.set("package.json", '{"name":"acme","scripts":{"validate":"stackra validate"}}');
    const process = mapped(new MemoryProcessRunnerDriver())
      .on("git init -q")
      .on("pnpm install")
      .on("pnpm exec stackra gen")
      .on("pnpm run typecheck")
      .on("pnpm run test")
      .on("pnpm run validate", {
        code: 1,
        output: "structure: approval-concurrency .github/workflows/deploy.yml\n",
      })
      .on("git add -A")
      .on("git commit -q -m chore: create the app with stackra create");
    const result = await runCommandForTest([CreateCommand], argv, { process, cwd: root });
    expect(result.exitCode).toBe(0);
    const all = `${result.stdout}${result.stderr}`;
    expect(all).toContain("the app's own checks report findings");
    expect(all).toContain("approval-concurrency");
    expect(result.stdout).toMatch(/Next[\s\S]*pnpm run validate/);
    expect(process.calls.map((call) => call.line)).toContain("git add -A");
  });

  /** `--no-check` skips the validate step with the type-check and the tests. */
  it("skips the app's own validate under --no-check (STA-3476)", async () => {
    extra.set("package.json", '{"name":"acme","scripts":{"validate":"stackra validate"}}');
    const process = mapped(new MemoryProcessRunnerDriver())
      .on("git init -q")
      .on("pnpm install")
      .on("pnpm exec stackra gen")
      .on("git add -A")
      .on("git commit -q -m chore: create the app with stackra create");
    const result = await runCommandForTest([CreateCommand], [...argv, "--no-check"], {
      process,
      cwd: root,
    });
    expect(result.exitCode).toBe(0);
    expect(process.calls.map((call) => call.line)).not.toContain("pnpm run validate");
  });

  // `--license` is the alias of `--licence` (F-08): this call keeps the spelling older scripts use.
  it("writes the package answers given as flags into package.json and LICENSE (A22)", async () => {
    const result = await runCommandForTest(
      [CreateCommand],
      [
        ...filesOnly,
        "--yes",
        "--description",
        "Orders and stock",
        "--license",
        "MIT",
        "--author",
        "Jane Doe <jane@example.com>",
        "--repository",
        "acme/shop",
      ],
      { cwd: root },
    );
    expect(result.exitCode).toBe(0);
    // The stub starter renames nothing, so the name stays the starter's.
    expect(manifestOf()).toMatchObject({
      name: "acme",
      description: "Orders and stock",
      license: "MIT",
      author: "Jane Doe <jane@example.com>",
      repository: { type: "git", url: "git+https://github.com/acme/shop.git" },
      homepage: "https://github.com/acme/shop#readme",
      bugs: { url: "https://github.com/acme/shop/issues" },
    });
    expect(readFileSync(join(root, "app", "LICENSE"), "utf8")).toMatch(
      /Copyright \(c\) \d{4} Jane Doe/,
    );
  });

  it("takes the licence as --licence, keeps --license as its alias, and refuses the two disagreeing (F-08)", async () => {
    const primary = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--licence", "ISC"],
      { cwd: root },
    );
    expect(primary.exitCode).toBe(0);
    expect(manifestOf()).toMatchObject({ license: "ISC" });
    expect(existsSync(join(root, "app", "LICENSE"))).toBe(true);

    // The same value twice is one answer.
    rmSync(join(root, "app"), { recursive: true, force: true });
    const both = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--licence", "MIT", "--license", "MIT"],
      { cwd: root },
    );
    expect(both.exitCode).toBe(0);
    expect(manifestOf()).toMatchObject({ license: "MIT" });

    // Two values are a usage error, and nothing is written.
    rmSync(join(root, "app"), { recursive: true, force: true });
    const clash = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--licence", "MIT", "--license", "ISC"],
      { cwd: root },
    );
    expect(clash.exitCode).toBe(2);
    expect(clash.stderr).toContain("--licence MIT and --license ISC disagree");
    expect(existsSync(join(root, "app"))).toBe(false);
  });

  it("asks nothing it requires in a run with no terminal: each question takes its default (A22)", async () => {
    const result = await runCommandForTest([CreateCommand], filesOnly, { cwd: root });
    expect(result.exitCode).toBe(0);
    // A starter with no licence field keeps none: the question's default is not an answer (L8).
    expect(manifestOf()).toEqual({ name: "acme", stackra: { scope: "@app" } });
    expect(existsSync(join(root, "app", "LICENSE"))).toBe(false);
  });

  it("asks the package questions after the starter's, in a terminal (A22)", async () => {
    const result = await runCommandForTest([CreateCommand], filesOnly, {
      cwd: root,
      answers: ["shop", "@acme", "free", "pnpm", "A shop", "ISC", "", "acme"],
    });
    expect(result.exitCode).toBe(0);
    expect(result.asked).toEqual([
      "What is the app called?",
      "Which npm scope do its members use?",
      "Which edition?",
      "Which package manager?",
      "Describe the app in one line",
      "Which licence?",
      "Who is the author? (Name <email>; empty for none)",
      "Where will the code live? (a GitHub handle, owner/repo or a git URL; empty for none)",
    ]);
    expect(manifestOf()).toMatchObject({
      description: "A shop",
      license: "ISC",
      homepage: "https://github.com/acme/shop#readme",
    });
    expect(manifestOf()).not.toHaveProperty("author");
    // The scope answer is recorded for `stackra new` (A15).
    expect(manifestOf()).toMatchObject({ stackra: { scope: "@acme" } });
    expect(readFileSync(join(root, "app", "LICENSE"), "utf8")).toMatch(/the shop authors/);
  });

  it("prints next steps the app it made can run, naming no engine (A33, L61)", async () => {
    extra.set(
      "package.json",
      '{"name":"acme","scripts":{"dev":"stackra dev","doctor":"stackra doctor"}}',
    );
    const result = await runCommandForTest([CreateCommand], [...filesOnly, "--yes"], { cwd: root });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("pnpm dev");
    expect(result.stdout).toContain("pnpm run doctor");
    expect(result.stdout).not.toMatch(/^\s*\W*\s*stackra doctor/m);
    expect(result.stdout).not.toMatch(/encore/i);
    // A starter without those scripts gets no step it cannot run.
    extra.set("package.json", '{"name":"acme"}');
    const bare = await runCommandForTest([CreateCommand], [...filesOnly, "--yes"], {
      cwd: join(root, "bare"),
    });
    expect(bare.stdout).not.toContain("pnpm dev");
    expect(bare.stdout).not.toContain("doctor");
  });

  it("renders the launch files from the app's own runway, over the starter's (A24, L25)", async () => {
    // A profile that takes nested paths too, so the service and the starter's launch file are written.
    extra.set(
      "stackra.starter.yaml",
      "version: 1\nrename: []\nprofiles:\n  minimal:\n    include: ['**']\n",
    );
    extra.set(
      "runway.yaml",
      "version: 3\nproject: app\nenvironments:\n  dev:\n    infra:\n      gateway:\n        port: 4000\n",
    );
    extra.set("services/example/package.json", '{"name":"@app/service-example"}');
    extra.set(".claude/launch.json", '{ "version": "0.0.1", "configurations": [] }\n');
    const result = await runCommandForTest([CreateCommand], [...filesOnly, "--yes"], { cwd: root });
    expect(result.exitCode).toBe(0);
    const launch = JSON.parse(
      readFileSync(join(root, "app", ".claude", "launch.json"), "utf8"),
    ) as {
      configurations: { name: string; port: number }[];
    };
    expect(launch.configurations.map(({ name, port }) => [name, port])).toEqual([
      ["app-api", 4000],
    ]);
    expect(readFileSync(join(root, "app", ".vscode", "tasks.json"), "utf8")).toContain(
      "dev: app-api",
    );
  });

  it("starts the repository before the install, so the install's hook step finds .git (A27, L128)", async () => {
    extra.set("lefthook.yml", "pre-commit:\n  jobs: []\n");
    const process = hooking("pnpm install");
    const result = await runCommandForTest([CreateCommand], argv, { process, cwd: root });
    expect(result.exitCode).toBe(0);
    expect(process.calls.map((call) => call.line)).toEqual([
      "git init -q",
      ...CONFIG,
      "pnpm install",
      "pnpm exec stackra gen",
      "pnpm run typecheck",
      "pnpm run test",
      "git add -A",
      "git commit -q -m chore: create the app with stackra create",
    ]);
    // The install wrote them, so the first commit runs them and nothing else had to.
    expect(hooksOf()).toEqual(["commit-msg", "pre-commit", "pre-push"]);
    expect(result.stdout).not.toContain("lefthook install");
  });

  it("runs the app's own hook install when the install left no hooks", async () => {
    extra.set("lefthook.yml", "pre-commit:\n  jobs: []\n");
    const process = hooking("pnpm exec lefthook install");
    const result = await runCommandForTest([CreateCommand], argv, { process, cwd: root });
    expect(result.exitCode).toBe(0);
    expect(process.calls.map((call) => call.line).slice(0, 6)).toEqual([
      "git init -q",
      ...CONFIG,
      "pnpm install",
      "pnpm exec lefthook install",
    ]);
    expect(hooksOf()).toEqual(["commit-msg", "pre-commit", "pre-push"]);
  });

  it("names the hook install in the next steps when it could not put the hooks in", async () => {
    extra.set("lefthook.yml", "pre-commit:\n  jobs: []\n");
    const process = hooking("never");
    const result = await runCommandForTest([CreateCommand], argv, { process, cwd: root });
    expect(result.exitCode).toBe(0);
    expect(hooksOf()).toEqual([]);
    expect(result.stdout).toContain("pnpm exec lefthook install");
  });

  it("says commits run the app's hooks, and names them and the rerun when they refuse the first commit (M3)", async () => {
    extra.set("lefthook.yml", "pre-commit:\n  jobs: []\n");
    const passed = await runCommandForTest([CreateCommand], argv, {
      process: hooking("pnpm install"),
      cwd: root,
    });
    expect(passed.exitCode).toBe(0);
    expect(passed.stdout).toContain("every commit runs the app's git hooks");
    rmSync(join(root, "app"), { recursive: true, force: true });
    const refused = hooking("pnpm install").on(
      "git commit -q -m chore: create the app with stackra create",
      {
        code: 1,
        output: "cspell: 1 issue in README.md\n",
      },
    );
    const result = await runCommandForTest([CreateCommand], argv, { process: refused, cwd: root });
    expect(result.exitCode).toBe(0);
    const all = `${result.stdout}${result.stderr}`;
    expect(all).toContain("the app's git hooks refused the first commit");
    expect(all).toContain(
      'git add -A && git commit -m "chore: create the app with stackra create"',
    );
    expect(result.stdout).toMatch(/Next[\s\S]*git add -A && git commit -m/);
    // A hook's refusal is not a missing identity: no `git config` step is named.
    expect(all).not.toContain("git has no user identity");
    expect(result.stdout).not.toContain("git config --global user.email");
  });

  it("names git's missing identity, not the hooks, when the first commit fails for it, with the two config commands (STA-3462)", async () => {
    extra.set("lefthook.yml", "pre-commit:\n  jobs: []\n");
    // What git printed on a fresh build box: no user.name or user.email, exit 128; the hooks themselves passed.
    const refused = hooking("pnpm install").on(
      "git commit -q -m chore: create the app with stackra create",
      {
        code: 128,
        output:
          "Author identity unknown\n\n*** Please tell me who you are.\n\nfatal: unable to auto-detect email address (got 'root@box.(none)')\n",
      },
    );
    const result = await runCommandForTest([CreateCommand], argv, { process: refused, cwd: root });
    expect(result.exitCode).toBe(0);
    const all = `${result.stdout}${result.stderr}`;
    expect(all).toContain("git has no user identity on this machine");
    expect(all).not.toContain("the app's git hooks refused the first commit");
    // The next steps set the identity before the commit they give to run again.
    expect(result.stdout).toMatch(
      /Next[\s\S]*git config --global user\.name "Your Name"[\s\S]*git config --global user\.email "you@example\.com"[\s\S]*git add -A && git commit -m/,
    );
  });

  it("names git's missing identity when the app has no hooks either (STA-3462)", async () => {
    const refused = mapped(new MemoryProcessRunnerDriver())
      .on("git init -q")
      .on("pnpm install")
      .on("pnpm exec stackra gen")
      .on("pnpm run typecheck")
      .on("pnpm run test")
      .on("git add -A")
      .on("git commit -q -m chore: create the app with stackra create", {
        code: 128,
        output: "fatal: no email was given and auto-detection is disabled\n",
      });
    const result = await runCommandForTest([CreateCommand], argv, { process: refused, cwd: root });
    expect(result.exitCode).toBe(0);
    const all = `${result.stdout}${result.stderr}`;
    expect(all).toContain("git has no user identity on this machine");
    expect(result.stdout).toContain('git config --global user.email "you@example.com"');
  });

  it("refuses an author with a line separator, which would break LICENSE's copyright line (L6)", async () => {
    const result = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--author", "Jane\u2028Doe"],
      { cwd: root },
    );
    expect(result.exitCode).not.toBe(0);
    expect(existsSync(join(root, "app"))).toBe(false);
  });

  it("reads the Stackra scope mapping in the new app's folder, after git init and before the install (ADR 0453)", async () => {
    const process = mapped(new MemoryProcessRunnerDriver()).on("git init -q").on("pnpm install");
    await runCommandForTest([CreateCommand], [...argv, "--no-check"], { process, cwd: root });
    const lines = process.calls.map((call) => call.line);
    expect(lines.slice(0, 5)).toEqual(["git init -q", ...CONFIG, "pnpm install"]);
    for (const call of process.calls.slice(1, 4)) expect(call.cwd).toBe(join(root, "app"));
  });

  it("refuses to install when a Stackra scope is unmapped and names the .npmrc line to add (ADR 0453)", async () => {
    const process = mapped(new MemoryProcessRunnerDriver(), "null\n")
      .on("git init -q")
      .on("pnpm install");
    const result = await runCommandForTest([CreateCommand], argv, { process, cwd: root });
    expect(result.exitCode).toBe(1);
    const out = `${result.stdout}${result.stderr}`;
    expect(out).toContain("not mapped: @stackra/* would install from https://registry.npmjs.org/");
    expect(out).toContain("@stackra:registry=https://npm.figentra.com/");
    expect(out).toContain("@stackra-pro:registry=https://npm.figentra.com/");
    expect(out).toContain("refusing to install");
    expect(process.calls.map((call) => call.line)).toEqual(["git init -q", ...CONFIG]);
  });

  it("refuses to install when the config maps a Stackra scope to npmjs (ADR 0453)", async () => {
    const process = mapped(new MemoryProcessRunnerDriver(), NPMJS)
      .on("git init -q")
      .on("pnpm install");
    const result = await runCommandForTest([CreateCommand], argv, { process, cwd: root });
    expect(result.exitCode).toBe(1);
    expect(`${result.stdout}${result.stderr}`).toContain(
      "mapped to https://registry.npmjs.org/, a public registry",
    );
    expect(process.calls.map((call) => call.line)).not.toContain("pnpm install");
  });

  it("only warns, and installs, when a scope maps to another host or the config cannot be read", async () => {
    const local = mapped(new MemoryProcessRunnerDriver(), '"http://localhost:8787/"\n')
      .on("git init -q")
      .on("pnpm install")
      .on("pnpm exec stackra gen");
    const mirrored = await runCommandForTest([CreateCommand], [...argv, "--no-check"], {
      process: local,
      cwd: root,
    });
    expect(mirrored.exitCode).toBe(0);
    expect(mirrored.stdout).toContain("mapped to http://localhost:8787/, not the Stackra registry");
    expect(local.calls.map((call) => call.line)).toContain("pnpm install");
    // No config read is scripted: each answers exit 127, so the rows are warnings, never a refusal.
    const unread = new MemoryProcessRunnerDriver()
      .on("git init -q")
      .on("pnpm install")
      .on("pnpm exec stackra gen");
    const result = await runCommandForTest([CreateCommand], [...argv, "--no-check"], {
      process: unread,
      cwd: join(root, "unread"),
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("could not read the package manager's config");
    expect(unread.calls.map((call) => call.line)).toContain("pnpm install");
  });

  it("checks the scopes against --registry, not a STACKRA_REGISTRY the flag overrode (STA-3624)", async () => {
    // The app's .npmrc maps the scopes to --registry; the check must judge them against that same host.
    vi.stubEnv("STACKRA_REGISTRY", "https://other.example.test/");
    try {
      const process = mapped(new MemoryProcessRunnerDriver(), '"https://registry.example.test/"\n')
        .on("git init -q")
        .on("pnpm install")
        .on("pnpm exec stackra gen");
      const result = await runCommandForTest(
        [CreateCommand],
        [...argv, "--no-check", "--registry", "https://registry.example.test"],
        { process, cwd: root },
      );
      expect(result.exitCode).toBe(0);
      expect(result.stdout).not.toContain("not the Stackra registry");
      expect(readFileSync(join(root, "app", ".npmrc"), "utf8")).toContain(
        "@stackra:registry=https://registry.example.test/",
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("reads no config with --no-install: nothing resolves until the developer installs", async () => {
    const process = new MemoryProcessRunnerDriver();
    const result = await runCommandForTest([CreateCommand], filesOnly, { process, cwd: root });
    expect(result.exitCode).toBe(0);
    expect(process.calls).toEqual([]);
    // The written .npmrc maps both scopes, so that install resolves from the Stackra registry.
    expect(readFileSync(join(root, "app", ".npmrc"), "utf8")).toBe(
      "@stackra:registry=https://npm.figentra.com/\n@stackra-pro:registry=https://npm.figentra.com/\n",
    );
  });

  it("places staging and production in --region, and in the starter's region under --yes", async () => {
    extra.set("runway.yaml", STARTER_RUNWAY);
    const placed = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--region", "us-east-1"],
      { cwd: root },
    );
    expect(placed.exitCode).toBe(0);
    expect(runwayOf()).toContain("  staging:\n    region: us-east-1\n    regions: [us-east-1]");
    expect(runwayOf()).toContain("  us-east-1:\n    cloud: aws\n    location: us-east-1");
    expect(runwayOf()).not.toContain("me-central-1");

    rmSync(join(root, "app"), { recursive: true });
    const kept = await runCommandForTest([CreateCommand], [...filesOnly, "--yes"], { cwd: root });
    expect(kept.exitCode).toBe(0);
    expect(runwayOf()).toContain("  me:\n    cloud: aws\n    location: me-central-1");
    expect(runwayOf()).toContain("  staging:\n    region: me\n    regions: [me]");
    expect(runwayOf()).toContain("  production:\n    region: me\n    regions: [me]");
    expect(regionIssuesOf()).toEqual([]);
  });

  it("writes --region naming the starter's own region on staging and production", async () => {
    extra.set("runway.yaml", STARTER_RUNWAY);
    const result = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--region", "me"],
      { cwd: root },
    );
    expect(result.exitCode).toBe(0);
    expect(runwayOf()).toContain("  staging:\n    region: me\n    regions: [me]");
    expect(runwayOf()).toContain("  production:\n    region: me\n    regions: [me]");
    expect(runwayOf()).toContain("location: me-central-1");
    expect(regionIssuesOf()).toEqual([]);
  });

  it("writes the question's default, the starter's region, on staging and production", async () => {
    extra.set("runway.yaml", STARTER_RUNWAY);
    // No terminal: the question takes its default, as Enter does.
    const result = await runCommandForTest([CreateCommand], [...filesOnly, ...answered], {
      cwd: root,
    });
    expect(result.exitCode).toBe(0);
    expect(runwayOf()).toContain("  staging:\n    region: me\n    regions: [me]");
    expect(runwayOf()).toContain("  production:\n    region: me\n    regions: [me]");
    expect(regionIssuesOf()).toEqual([]);
  });

  it("asks where staging and production run when nothing says", async () => {
    extra.set("runway.yaml", STARTER_RUNWAY);
    const result = await runCommandForTest([CreateCommand], [...filesOnly, ...answered], {
      cwd: root,
      // The surface question comes first (no surface chosen), then the region (STA-3662).
      answers: [[], "europe-west1", "", "UNLICENSED", "", ""],
    });
    expect(result.exitCode).toBe(0);
    expect(runwayOf()).toContain("    region: europe-west1");
    expect(runwayOf()).toContain("    cloud: gcp\n    location: europe-west1");
  });

  /** The minimal profile keeps staging and production commented out: nothing to place, so nothing is asked (R6). */
  it("asks no region and warns on --region when the root runway has nothing to place", async () => {
    const minimal =
      "version: 3\nproject: app\nenvironments:\n  dev:\n    infra:\n      gateway:\n        port: 4000\n" +
      "    # Uncomment when this app ships.\n    #   staging:\n    #     region: <me, eu or ksa>\n";
    extra.set("runway.yaml", minimal);
    const asked = await runCommandForTest([CreateCommand], [...filesOnly, ...answered], {
      cwd: root,
      // The surface question (no surface chosen), then the package questions (STA-3662).
      answers: [[], "", "UNLICENSED", "", ""],
    });
    expect(asked.exitCode).toBe(0);
    expect(asked.asked.some((question) => question.startsWith("Where do staging"))).toBe(false);

    // The warning is a terminal line: `--json` writes nothing but the result, so it is checked without it.
    rmSync(join(root, "app"), { recursive: true });
    const flagged = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--region", "us-east-1"],
      { cwd: root },
    );
    expect(flagged.exitCode).toBe(0);
    expect(runwayOf()).toBe(minimal);
    expect(`${flagged.stdout}${flagged.stderr}`).toContain(
      "--region us-east-1 placed nothing: the starter's root runway has no staging or production yet",
    );

    // Under `--json` the result does not report a region the app never got.
    rmSync(join(root, "app"), { recursive: true });
    const json = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--region", "us-east-1", "--json"],
      { cwd: root },
    );
    expect(json.exitCode).toBe(0);
    expect((json.json as { data: Record<string, unknown> }).data).not.toHaveProperty("region");

    // A name that is no region is still refused.
    rmSync(join(root, "app"), { recursive: true });
    const refused = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--region", "us"],
      { cwd: root },
    );
    expect(refused.exitCode).toBe(1);
  });

  /** A tarball holds no links: create makes the agent links, so the app passes `agents check` as created (R5). */
  it("makes the agent links and keeps the starter's CLAUDE.md, so agents check passes", async () => {
    const documented =
      "<!--\nStackra file contract:\nPurpose: Claude Code's entry file; it imports AGENTS.md.\n-->\n\n@AGENTS.md\n";
    extra.set(
      "stackra.starter.yaml",
      "version: 1\nrename: []\nprofiles:\n  minimal:\n    include: ['**']\n",
    );
    extra.set("AGENTS.md", "# Agents\n");
    extra.set("CLAUDE.md", documented);
    extra.set(".claude/launch.json", '{ "version": "0.0.1", "configurations": [] }\n');
    extra.set(".agents/templates/note.md", "# Note\n");
    const result = await runCommandForTest([CreateCommand], [...filesOnly, "--yes"], { cwd: root });
    expect(result.exitCode).toBe(0);
    const app = join(root, "app");
    expect(lstatSync(join(app, ".claude/hooks/guard.mjs")).isSymbolicLink()).toBe(true);
    expect(lstatSync(join(app, ".claude/templates/note.md")).isSymbolicLink()).toBe(true);
    expect(readFileSync(join(app, "CLAUDE.md"), "utf8")).toBe(documented);
    const check = syncAgents(app, { check: true });
    expect([...check.drift, ...check.conflict, ...check.broken]).toEqual([]);
  });

  it("refuses a --region that is no region before writing anything", async () => {
    extra.set("runway.yaml", STARTER_RUNWAY);
    const result = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--region", "us"],
      { cwd: root },
    );
    expect(result.exitCode).toBe(1);
    expect(`${result.stdout}${result.stderr}`).toContain(
      "--region us is not a region Runway knows",
    );
    expect(existsSync(join(root, "app"))).toBe(false);
  });

  it("is documented in the package README: a Commands row and every option in New apps", () => {
    const readme = readFileSync(new URL("../../../../README.md", import.meta.url), "utf8");
    expect(readme).toMatch(/^\| `stackra create <directory>` +\|/m);
    const start = readme.indexOf("\n## New apps\n");
    expect(start).toBeGreaterThan(-1);
    const end = readme.indexOf("\n## ", start + 1);
    const section = readme.slice(start, end === -1 ? undefined : end);
    const { options } = readCommand(CreateCommand);
    expect(options.length).toBeGreaterThan(0);
    // A switch that defaults to on is written as its negation (`--no-git`); every other option by its flag.
    const flags = options.map((option) =>
      option.kind === "boolean" && option.default === true
        ? `--no-${option.flag}`
        : `--${option.flag}`,
    );
    const rows = new Set([...section.matchAll(/^\| `(--[a-z-]+)/gm)].map((match) => match[1]));
    expect(flags.filter((flag) => !rows.has(flag))).toEqual([]);
    expect([...rows].filter((row) => !flags.includes(row ?? ""))).toEqual([]);
  });

  it("writes the chosen surfaces' runway entries, the console line package and the mobile assets (STA-3662)", async () => {
    extra.set("runway.yaml", "version: 3\nproject: app\nenvironments:\n  dev: {}\n");
    extra.set("pnpm-workspace.yaml", 'catalogs:\n  stackra:\n    "@stackra/cli": 0.1.0\n');
    extra.set("assets/store/app/en/name.txt", "Acme\n");
    extra.set("assets/store/app/ar/name.txt", "أكمي\n");
    const result = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--surfaces", "mobile,console"],
      { cwd: root },
    );
    expect(result.exitCode).toBe(0);
    const runway = parse(runwayOf()) as Record<string, Record<string, Record<string, unknown>>>;
    expect(runway["surfaces"]).toEqual({
      console: { shell: "stackra/console@0", delivery: "static" },
    });
    expect(runway["mobile"]?.["app"]).toMatchObject({
      template: "stackra/mobile@0",
      store: "assets/store/app",
      identity: { ios: { bundleId: "com.app.app" }, scheme: "app" },
    });
    expect(manifestOf()["devDependencies"]).toEqual({
      "@stackra/stackra-console": "catalog:stackra",
    });
    // The per-locale store listing the profile left out comes with the mobile app.
    for (const locale of ["en", "ar"])
      expect(existsSync(join(root, "app", "assets/store/app", locale, "name.txt"))).toBe(true);
    expect(result.stdout).toContain("set mobile.app.identity");
  });

  it("asks which surfaces in a terminal, and says which it kept in a run without one (STA-3662)", async () => {
    extra.set(
      "runway.yaml",
      "version: 3\nproject: app\nsurfaces:\n  console:\n    shell: stackra/console@0\nenvironments:\n  dev: {}\n",
    );
    const asked = await runCommandForTest([CreateCommand], [...filesOnly, ...answered], {
      cwd: root,
      answers: [["admin"], "", "UNLICENSED", "", ""],
    });
    expect(asked.exitCode).toBe(0);
    expect(asked.asked[0]).toBe("Which surfaces does the app ship?");
    expect(Object.keys((parse(runwayOf()) as { surfaces: object }).surfaces)).toEqual(["admin"]);

    // No terminal and no flag: nothing asked, the profile's own surfaces kept, and the run says so.
    rmSync(join(root, "app"), { recursive: true });
    const kept = await runCommandForTest([CreateCommand], filesOnly, { cwd: root });
    expect(kept.exitCode).toBe(0);
    expect(kept.asked).toEqual([]);
    expect(Object.keys((parse(runwayOf()) as { surfaces: object }).surfaces)).toEqual(["console"]);
    expect(`${kept.stdout}${kept.stderr}`).toContain(
      "surfaces: console (the minimal profile's own; pass --surfaces console,admin,mobile or none to choose)",
    );
  });

  it("refuses an unknown surface as a usage error, before the starter (STA-3662)", async () => {
    const result = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--surfaces", "console,till"],
      { cwd: root },
    );
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("till is not a surface");
    expect(existsSync(join(root, "app"))).toBe(false);
  });

  it("refuses a --profile that is not a starter profile as a usage error, before the starter (F-09)", async () => {
    const result = await runCommandForTest(
      [CreateCommand],
      [...filesOnly, "--yes", "--profile", "tiny"],
      { cwd: root },
    );
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("minimal, internal, full");
    // Nothing was fetched or written: the folder was never made.
    expect(existsSync(join(root, "app"))).toBe(false);
  });
});
