/**
 * Stackra file contract:
 * Purpose: unit tests of the `stackra check` phases: their order, and how the tool phases read their tool's output
 *          (oxfmt, cspell, gitleaks, oxlint, turbo typecheck and test) with the tool replaced, plus
 *          "skipped (not installed)" with the typed `notInstalled` mark when it cannot start (review L2). oxfmt's exit
 *          2 (a file it could not parse) fails the format phase instead of passing it (review L4). The phases that
 *          took over an app's hand-written CI (STA-3278) are held to the scripts and steps they replace: `commits`
 *          (preview-gate's commit lint: range and title from CI's environment, bot branches and pushes skipped, a
 *          terminal run against origin/main), `tiers` (test-tiers.mjs: a member with int tests and no `test:int`,
 *          no turbo task), `deps` (the OSV job), `migrations` (the Squawk step: four groups, findings at file, line
 *          and column) and `build`/`test-int` (turbo); gitleaks scans HEAD's history when no base is given.
 * Boundary: test only; `runCaptured` is replaced, so no tool runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decision 3); ADR 0022 (test placement).
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { SQUAWK_PIN } from "@stackra/runway";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BUILD_PHASE } from "#node/constants/build-phase.constant";
import { CHECK_PHASE_NAMES } from "#node/constants/check-phase-names.constant";
import { CI_VARIABLES } from "#node/constants/ci-variables.constant";
import { CHECK_PHASES } from "#node/constants/check-phases.constant";
import { COMMITS_PHASE } from "#node/constants/commits-phase.constant";
import { DEPS_PHASE } from "#node/constants/deps-phase.constant";
import { FORMAT_PHASE } from "#node/constants/format-phase.constant";
import { LINT_PHASE } from "#node/constants/lint-phase.constant";
import { MIGRATIONS_PHASE } from "#node/constants/migrations-phase.constant";
import { SECRETS_PHASE } from "#node/constants/secrets-phase.constant";
import { SPELLING_PHASE } from "#node/constants/spelling-phase.constant";
import { TEST_INT_PHASE } from "#node/constants/test-int-phase.constant";
import { TEST_PHASE } from "#node/constants/test-phase.constant";
import { TIERS_PHASE } from "#node/constants/tiers-phase.constant";
import { TYPECHECK_PHASE } from "#node/constants/typecheck-phase.constant";
import { captureIo } from "#node/functions/capture-io.function";
import type { CheckRun } from "#node/types/check-run.type";
import type { ToolOutput } from "#node/types/tool-output.type";

const tool = vi.hoisted(() => ({
  calls: [] as {
    command: string;
    args: readonly string[];
    env?: Readonly<Record<string, string>>;
  }[],
  outputs: [] as (ToolOutput | undefined)[],
  // The text of each file commitlint was handed with `--edit`, read while it exists (the phase removes it after).
  edited: [] as string[],
}));

vi.mock("#node/functions/run-captured.function", () => ({
  runCaptured: async (
    command: string,
    args: readonly string[],
    _cwd: string,
    _timeoutMs?: number,
    env?: Readonly<Record<string, string>>,
  ) => {
    tool.calls.push({ command, args, ...(env === undefined ? {} : { env }) });
    if (args[0] === "--edit" && args[1] !== undefined) {
      const { readFileSync } = await import("node:fs");
      tool.edited.push(readFileSync(args[1], "utf8"));
    }
    return tool.outputs.shift();
  },
}));

/** A run over a fresh folder. */
function runIn(
  root = mkdtempSync(join(tmpdir(), "phase-")),
  extra: Partial<CheckRun> = {},
): CheckRun {
  return {
    root,
    fix: false,
    files: undefined,
    base: undefined,
    ci: false,
    io: captureIo().io,
    ...extra,
  };
}

beforeEach(() => {
  tool.calls = [];
  tool.outputs = [];
  tool.edited = [];
});

afterEach(() => {
  vi.unstubAllEnvs();
});

/** Writes `files` (path to text) under a fresh folder and returns it. */
function repo(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), "phase-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** The environment a pull request run of the generated workflow sets, cleared by default. */
function prEnv(values: Partial<Record<string, string>> = {}): void {
  for (const name of [
    "STACKRA_COMMITS_FROM",
    "STACKRA_COMMITS_TO",
    "STACKRA_PR_BRANCH",
    "STACKRA_PR_TITLE",
  ])
    vi.stubEnv(name, values[name] ?? "");
}

/** The history range of one gitleaks call: the value after `--log-opts`. */
function logRange(args: readonly string[]): string | undefined {
  return args[args.indexOf("--log-opts") + 1];
}

/** A workspace with one service that declares a tenant-owned model and one package with an authored int test. */
function tiered(turbo: string, serviceScripts: string): string {
  return repo({
    "pnpm-workspace.yaml": "packages:\n  - services/*\n  - packages/*\n",
    "turbo.jsonc": turbo,
    "services/shop/package.json": `{ "name": "@acme/shop", "stackra": { "tier": "service" }, "scripts": ${serviceScripts}, "dependencies": { "@stackra/database": "1", "@stackra/tenancy": "1" }, "devDependencies": { "@stackra/testing": "1" } }`,
    "services/shop/src/node/models/order.model.ts":
      "class Order extends BelongsToTenant(Model) {}\n",
    "packages/kit/package.json":
      '{ "name": "@acme/kit", "scripts": { "test:int": "stackra test --tier int" } }',
    "packages/kit/src/__tests__/kit.int.test.ts": "",
  });
}

describe("check phases", () => {
  it("are named in CHECK_PHASE_NAMES, the list the CI writer checks allowSkip against", () => {
    expect(CHECK_PHASE_NAMES).toEqual(CHECK_PHASES.map((phase) => phase.name));
  });

  it("run in the order of the quality-gate proposal", () => {
    expect(CHECK_PHASES.map((phase) => phase.name)).toEqual([
      "config",
      "format",
      "spelling",
      "secrets",
      "structure",
      "docs",
      "lint",
      "hooks",
      "gen",
      "typecheck",
      "catalogues",
      "commits",
      "tiers",
      "deps",
      "build",
      "migrations",
      "test",
      "test-int",
    ]);
  });

  it("report skipped (not installed) when the tool cannot start", async () => {
    for (const phase of [
      FORMAT_PHASE,
      SPELLING_PHASE,
      LINT_PHASE,
      TYPECHECK_PHASE,
      TEST_PHASE,
      TEST_INT_PHASE,
      BUILD_PHASE,
    ]) {
      tool.outputs = [undefined];
      // test-int runs only where turbo has the task (STA-3278 review, L6).
      expect(
        await phase.run(runIn(repo({ "turbo.jsonc": '{ "tasks": { "test:int": {} } }' }))),
      ).toEqual({
        findings: [],
        skipped: "not installed",
        notInstalled: true,
      });
    }
  });

  it("format lists unformatted files as fixable, writes first with --fix, and skips an empty affected set", async () => {
    tool.outputs = [{ code: 1, stdout: "a.ts\nb.md\n", stderr: "" }];
    const { findings } = await FORMAT_PHASE.run(runIn());
    expect(findings.map((f) => [f.path, f.fixable])).toEqual([
      ["a.ts", true],
      ["b.md", true],
    ]);
    tool.outputs = [
      { code: 0, stdout: "", stderr: "" },
      { code: 0, stdout: "", stderr: "" },
    ];
    await FORMAT_PHASE.run(runIn(undefined, { fix: true, files: ["a.ts"] }));
    expect(tool.calls.slice(-2).map((call) => call.args[0])).toEqual([
      "--write",
      "--list-different",
    ]);
    expect(await FORMAT_PHASE.run(runIn(undefined, { files: [] }))).toEqual({ findings: [] });
  });

  it("format fails on oxfmt's exit 2, a file it could not parse, keeping the files it listed (L4)", async () => {
    tool.outputs = [
      {
        code: 2,
        stdout: "b.ts",
        stderr:
          "  x Unexpected token\nError occurred when checking code style in the above files.\n",
      },
    ];
    const { findings } = await FORMAT_PHASE.run(runIn());
    expect(findings.map((f) => [f.path, f.rule, f.severity])).toEqual([
      ["b.ts", "format", "error"],
      [".", "exit", "error"],
    ]);
    expect(findings[1]?.message).toBe(
      "oxfmt exited 2: Error occurred when checking code style in the above files.",
    );
    tool.outputs = [{ code: 1, stdout: "", stderr: "Failed to load configuration file.\n" }];
    expect((await FORMAT_PHASE.run(runIn())).findings.map((f) => f.rule)).toEqual(["exit"]);
  });

  it("spelling reads cspell's issue lines", async () => {
    tool.outputs = [{ code: 1, stdout: "./docs/a.md:3:7 - Unknown word (colour)\n", stderr: "" }];
    const { findings } = await SPELLING_PHASE.run(runIn());
    expect(findings).toEqual([
      expect.objectContaining({
        path: "docs/a.md",
        line: 3,
        column: 7,
        rule: "unknown-word",
        adr: "0300",
      }),
    ]);
  });

  it("secrets reports a failed gitleaks run without a report as an exit finding", async () => {
    tool.outputs = [{ code: 126, stdout: "", stderr: "bad flag\n" }];
    const { findings } = await SECRETS_PHASE.run(runIn());
    expect(findings).toEqual([
      expect.objectContaining({ rule: "exit", message: "gitleaks exited 126: bad flag" }),
    ]);
  });

  it("lint reads oxlint's JSON, keeps warnings non-failing, and only lints JS and TS files", async () => {
    const diagnostics = [
      {
        message: "no debugger",
        code: "eslint(no-debugger)",
        severity: "error",
        filename: "a.ts",
        labels: [{ span: { line: 2, column: 13 } }],
      },
      {
        message: "unused",
        code: "eslint(no-unused-vars)",
        severity: "warning",
        filename: "a.ts",
        labels: [],
      },
    ];
    tool.outputs = [{ code: 1, stdout: JSON.stringify({ diagnostics }), stderr: "" }];
    const { findings } = await LINT_PHASE.run(runIn(undefined, { files: ["a.ts", "README.md"] }));
    expect(findings.map((f) => [f.rule, f.line, f.severity])).toEqual([
      ["eslint(no-debugger)", 2, "error"],
      ["eslint(no-unused-vars)", null, "warning"],
    ]);
    expect(tool.calls[0]?.args).toEqual(["-f", "json", "a.ts"]);
  });

  it("typecheck locates compiler errors in their member through the turbo prefix", async () => {
    const root = mkdtempSync(join(tmpdir(), "phase-"));
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*/*\n");
    mkdirSync(join(root, "packages/data/demo"), { recursive: true });
    writeFileSync(join(root, "packages/data/demo/package.json"), '{ "name": "@stackra/demo" }');
    tool.outputs = [
      {
        code: 1,
        stdout:
          "@stackra/demo:typecheck: src/a.ts(4,9): error TS2322: Type 'x' is not assignable.\n",
        stderr: "",
      },
    ];
    const { findings } = await TYPECHECK_PHASE.run(
      runIn(root, { files: ["x"], base: "origin/dev" }),
    );
    expect(findings).toEqual([
      expect.objectContaining({
        path: "packages/data/demo/src/a.ts",
        line: 4,
        column: 9,
        rule: "TS2322",
      }),
    ]);
    expect(tool.calls[0]?.args).toContain("--filter=...[origin/dev]");
  });

  it("typecheck falls back to tsc per member when turbo reports a dependency cycle", async () => {
    const root = mkdtempSync(join(tmpdir(), "phase-"));
    writeFileSync(join(root, "pnpm-workspace.yaml"), "packages:\n  - packages/*/*\n");
    for (const name of ["demo", "other"]) {
      mkdirSync(join(root, "packages/data", name), { recursive: true });
      writeFileSync(
        join(root, "packages/data", name, "package.json"),
        `{ "name": "@stackra/${name}" }`,
      );
    }
    writeFileSync(join(root, "packages/data/demo/tsconfig.json"), "{}");
    tool.outputs = [
      {
        code: 1,
        stdout: "",
        stderr:
          "  x Invalid task configuration\n  | dependency cycle, or by explicit task references that form a loop.\n",
      },
      { code: 2, stdout: "src/a.ts(4,9): error TS2322: Type 'x' is not assignable.\n", stderr: "" },
    ];
    const { findings } = await TYPECHECK_PHASE.run(runIn(root));
    expect(findings).toEqual([
      expect.objectContaining({
        path: "packages/data/demo/src/a.ts",
        line: 4,
        column: 9,
        rule: "TS2322",
      }),
    ]);
    expect(tool.calls.map((call) => call.command)).toEqual(["turbo", "tsc"]);
    expect(tool.calls[1]?.args).toEqual(["--noEmit", "-p", join(root, "packages/data/demo")]);

    tool.calls = [];
    tool.outputs = [undefined];
    expect(
      await TYPECHECK_PHASE.run(runIn(root, { files: ["packages/data/other/src/b.ts"] })),
    ).toEqual({
      findings: [],
      skipped: "not installed",
      notInstalled: true,
    });
    expect(tool.calls.map((call) => call.command)).toEqual(["turbo"]);
  });

  it("test names each failed turbo task", async () => {
    tool.outputs = [
      { code: 1, stdout: " Failed:    @stackra/a#test, @stackra/b#test\n", stderr: "" },
    ];
    const { findings } = await TEST_PHASE.run(runIn());
    expect(findings.map((f) => f.message)).toEqual([
      "@stackra/a#test failed; run `turbo run @stackra/a#test` for the output",
      "@stackra/b#test failed; run `turbo run @stackra/b#test` for the output",
    ]);
  });

  it("secrets scans HEAD's history without a base and base..HEAD with one", async () => {
    tool.outputs = [
      { code: 0, stdout: "", stderr: "" },
      { code: 0, stdout: "", stderr: "" },
    ];
    await SECRETS_PHASE.run(runIn());
    await SECRETS_PHASE.run(runIn(undefined, { base: "origin/dev" }));
    expect(tool.calls.map((call) => logRange(call.args))).toEqual(["HEAD", "origin/dev..HEAD"]);
  });

  it("build and test-int run their turbo task and name each failed one", async () => {
    tool.outputs = [
      { code: 1, stdout: " Failed:    @acme/shop#build\n", stderr: "" },
      { code: 1, stdout: " Failed:    @acme/shop#test:int\n", stderr: "" },
    ];
    expect((await BUILD_PHASE.run(runIn())).findings.map((f) => f.message)).toEqual([
      "@acme/shop#build failed; run `turbo run @acme/shop#build` for the output",
    ]);
    const withTask = repo({
      "turbo.jsonc": '{ "tasks": { "test:int": { "dependsOn": ["gen"] } } }',
    });
    expect((await TEST_INT_PHASE.run(runIn(withTask))).findings.map((f) => f.message)).toEqual([
      "@acme/shop#test:int failed; run `turbo run @acme/shop#test:int` for the output",
    ]);
    expect(tool.calls.map((call) => call.args.slice(0, 2))).toEqual([
      ["run", "build"],
      ["run", "test:int"],
    ]);
  });

  it("test-int passes with its reason where turbo has no test:int task", async () => {
    expect(await TEST_INT_PHASE.run(runIn(repo({ "turbo.jsonc": '{ "tasks": {} }' })))).toEqual({
      findings: [],
      skipped: "no test:int task in the turbo config, so no integration tier to run",
    });
    expect(tool.calls).toEqual([]);
  });

  describe("commits", () => {
    it("lints the pull request title and range CI passes, each problem at its message", async () => {
      prEnv({
        STACKRA_COMMITS_FROM: "base1",
        STACKRA_COMMITS_TO: "head1",
        STACKRA_PR_TITLE: "Add things",
      });
      tool.outputs = [
        {
          code: 1,
          stdout:
            "⧗   input: Add things\n✖   subject may not be empty [subject-empty]\n✖   type may not be empty [type-empty]\n\n✖   found 2 problems, 0 warnings\n",
          stderr: "",
        },
        {
          code: 1,
          stdout:
            "⧗   input: fix: ok\n⚠   body must have leading blank line [body-leading-blank]\n⧗   input: wip\n✖   type may not be empty [type-empty]\n",
          stderr: "",
        },
      ];
      const { findings } = await COMMITS_PHASE.run(runIn(undefined, { ci: true }));
      expect(findings.map((f) => [f.rule, f.severity, f.message])).toEqual([
        ["subject-empty", "error", 'pull request title: "Add things": subject may not be empty'],
        ["type-empty", "error", 'pull request title: "Add things": type may not be empty'],
        [
          "body-leading-blank",
          "warning",
          'commits base1..head1: "fix: ok": body must have leading blank line',
        ],
        ["type-empty", "error", 'commits base1..head1: "wip": type may not be empty'],
      ]);
      expect(tool.calls[0]?.args[0]).toBe("--edit");
      expect(tool.calls[1]?.args).toEqual(["--from", "base1", "--to", "head1"]);
    });

    it("hands a title with shell characters to commitlint in a file, never in its arguments", async () => {
      const title = "feat: $(touch /tmp/pwned) `id` \"quoted\" 'single' ; rm -rf ~ && echo $HOME";
      prEnv({ STACKRA_COMMITS_FROM: "base1", STACKRA_PR_TITLE: title });
      tool.outputs = [
        { code: 0, stdout: "", stderr: "" },
        { code: 0, stdout: "", stderr: "" },
      ];
      expect(await COMMITS_PHASE.run(runIn(undefined, { ci: true }))).toEqual({ findings: [] });
      expect(tool.edited).toEqual([`${title}\n`]);
      for (const call of tool.calls) expect(call.args.join(" ")).not.toContain("pwned");
    });

    it("skips a push in CI and a bot branch, and lints origin/main..HEAD in a terminal", async () => {
      prEnv();
      vi.stubEnv("CI", "true");
      expect(await COMMITS_PHASE.run(runIn(undefined, { ci: true }))).toEqual({
        findings: [],
        skipped: "not a pull request",
      });
      prEnv({ STACKRA_PR_BRANCH: "renovate/oxfmt-0.x", STACKRA_COMMITS_FROM: "a" });
      expect((await COMMITS_PHASE.run(runIn(undefined, { ci: true }))).skipped).toBe(
        "bot branch renovate/oxfmt-0.x writes its own messages",
      );
      expect(tool.calls).toEqual([]);

      prEnv();
      tool.outputs = [
        { code: 0, stdout: "abc\n", stderr: "" },
        { code: 0, stdout: "", stderr: "" },
      ];
      expect(await COMMITS_PHASE.run(runIn())).toEqual({ findings: [] });
      expect(tool.calls.map((call) => [call.command, ...call.args])).toEqual([
        ["git", "rev-parse", "--verify", "--quiet", "origin/main"],
        ["commitlint", "--from", "origin/main", "--to", "HEAD"],
      ]);

      tool.outputs = [{ code: 1, stdout: "", stderr: "" }];
      expect((await COMMITS_PHASE.run(runIn())).skipped).toBe("no origin/main to compare with");
    });

    it("lints the branch's range under --ci on a laptop, where no CI variable is set", async () => {
      prEnv();
      for (const name of CI_VARIABLES) vi.stubEnv(name, "");
      tool.outputs = [
        { code: 0, stdout: "abc\n", stderr: "" },
        { code: 0, stdout: "", stderr: "" },
      ];
      // `--ci` makes `ci` true, but with no pull request this is a terminal: the branch's range is known.
      expect(await COMMITS_PHASE.run(runIn(undefined, { ci: true, base: "origin/dev" }))).toEqual({
        findings: [],
      });
      expect(tool.calls.map((call) => [call.command, ...call.args])).toEqual([
        ["git", "rev-parse", "--verify", "--quiet", "origin/dev"],
        ["commitlint", "--from", "origin/dev", "--to", "HEAD"],
      ]);
    });

    it("fails a commitlint run that printed no problem, and is not installed without commitlint", async () => {
      prEnv({ STACKRA_COMMITS_FROM: "a" });
      tool.outputs = [
        { code: 1, stdout: "", stderr: "Cannot find module @stackra/commitlint-config\n" },
      ];
      expect((await COMMITS_PHASE.run(runIn(undefined, { ci: true }))).findings).toEqual([
        expect.objectContaining({
          rule: "exit",
          message: "commitlint exited 1: Cannot find module @stackra/commitlint-config",
        }),
      ]);
      tool.outputs = [undefined];
      expect((await COMMITS_PHASE.run(runIn(undefined, { ci: true }))).notInstalled).toBe(true);
    });
  });

  describe("tiers", () => {
    it("names a member with int tests and no test:int script, and a turbo config without the task", async () => {
      const root = tiered('{ "tasks": { "test": {} } }', "{}");
      tool.outputs = [
        {
          code: 0,
          stdout: [
            "packages/kit/package.json",
            "packages/kit/src/__tests__/kit.int.test.ts",
            "services/shop/package.json",
            "services/shop/src/node/models/order.model.ts",
          ].join("\0"),
          stderr: "",
        },
      ];
      const { findings } = await TIERS_PHASE.run(runIn(root));
      expect(findings.map((f) => [f.path, f.rule])).toEqual([
        ["services/shop/package.json", "int-script-missing"],
        ["turbo.jsonc", "int-task-missing"],
      ]);
      expect(findings[0]?.message).toContain(
        "gen writes its tenant-isolation test (src/node/models/order.model.ts is tenant-owned)",
      );
    });

    it("passes a wired workspace and one without int tests", async () => {
      const root = tiered(
        '{ "tasks": { "test:int": { "dependsOn": ["gen"] } } }',
        '{ "test:int": "stackra test --tier int" }',
      );
      tool.outputs = [
        {
          code: 0,
          stdout:
            "services/shop/src/node/models/order.model.ts\0packages/kit/src/__tests__/kit.int.test.ts",
          stderr: "",
        },
      ];
      expect(await TIERS_PHASE.run(runIn(root))).toEqual({ findings: [] });
      tool.outputs = [{ code: 0, stdout: "", stderr: "" }];
      expect(await TIERS_PHASE.run(runIn(tiered("{}", "{}")))).toEqual({ findings: [] });
    });
  });

  describe("deps", () => {
    it("reports each vulnerability group of a locked package with its ids, aliases and severity", async () => {
      const root = repo({ "pnpm-lock.yaml": "lockfileVersion: '9.0'\n" });
      const report = {
        results: [
          {
            packages: [
              {
                package: { name: "lodash", version: "4.17.15" },
                groups: [
                  {
                    ids: ["GHSA-29mw-wpgm-hmr9"],
                    aliases: ["CVE-2020-28500", "GHSA-29mw-wpgm-hmr9"],
                    max_severity: "5.3",
                  },
                ],
                vulnerabilities: [{ id: "GHSA-29mw-wpgm-hmr9", summary: "ReDoS in toNumber" }],
              },
            ],
          },
        ],
      };
      tool.outputs = [{ code: 1, stdout: JSON.stringify(report), stderr: "" }];
      const { findings } = await DEPS_PHASE.run(runIn(root, { ci: true }));
      expect(findings).toEqual([
        expect.objectContaining({
          rule: "GHSA-29mw-wpgm-hmr9",
          path: "pnpm-lock.yaml",
          adr: "0174",
          message:
            "lodash@4.17.15: GHSA-29mw-wpgm-hmr9 (CVE-2020-28500), severity 5.3: ReDoS in toNumber; upgrade it, or record an ignore with its reason in osv-scanner.toml",
        }),
      ]);
      expect(tool.calls[0]?.args).toEqual([
        "scan",
        "source",
        "--lockfile=pnpm-lock.yaml",
        "--format",
        "json",
      ]);
    });

    it("skips without a lockfile or packages, and fails a scan that could not report", async () => {
      expect((await DEPS_PHASE.run(runIn())).skipped).toBe("no pnpm-lock.yaml");
      // A plain terminal run needs no network: the scan is CI's, or `--ci`'s (STA-3278 review, M4).
      expect((await DEPS_PHASE.run(runIn(repo({ "pnpm-lock.yaml": "" })))).skipped).toBe(
        "runs in CI (needs the network; --ci runs it here)",
      );
      expect(tool.calls).toEqual([]);
      const root = repo({ "pnpm-lock.yaml": "" });
      tool.outputs = [{ code: 128, stdout: "", stderr: "No package sources found" }];
      expect((await DEPS_PHASE.run(runIn(root, { ci: true }))).skipped).toBe(
        "no package in pnpm-lock.yaml to scan",
      );
      tool.outputs = [{ code: 127, stdout: "", stderr: "network unreachable\n" }];
      expect((await DEPS_PHASE.run(runIn(root, { ci: true }))).findings.map((f) => f.rule)).toEqual(
        ["exit"],
      );
      tool.outputs = [{ code: 0, stdout: '{"results":[]}', stderr: "" }];
      expect(await DEPS_PHASE.run(runIn(root, { ci: true }))).toEqual({ findings: [] });
    });
  });

  describe("migrations", () => {
    it("lints each group with its flags and reports violations at their file, line and column", async () => {
      const root = repo({
        "pnpm-workspace.yaml": "packages:\n  - services/*\n",
        "services/shop/package.json": '{ "name": "@acme/shop" }',
        "services/shop/.stackra/migrations/0001_orders.up.sql":
          "CREATE TABLE orders (id bigint);\n",
        "services/shop/.stackra/migrations/0002_orders_index.up.sql":
          "-- stackra:transactional=false\nCREATE INDEX CONCURRENTLY i ON orders (id);\n",
        "services/shop/.stackra/migrations/0003_audit.up.sql":
          "-- stackra:transactional=true\n-- generated by stackra gen 0.34.0 from audit (@stackra/audit/src/node/database)\nALTER TABLE audit DROP CONSTRAINT c;\n",
        "services/shop/.stackra/migrations/0001_orders.down.sql": "DROP TABLE orders;\n",
      });
      const violation = {
        file: "services/shop/.stackra/migrations/0001_orders.up.sql",
        line: 0,
        column: 13,
        message: "adding a field",
        help: "make it nullable",
        rule_name: "adding-required-field",
      };
      tool.outputs = [
        // `mise where` finds the pinned release: its exit code, never its wording, picks mise.
        {
          code: 0,
          stdout: "/home/ci/.local/share/mise/installs/github-sbdchd-squawk/2.71.0\n",
          stderr: "",
        },
        { code: 1, stdout: JSON.stringify([violation]), stderr: "" },
        { code: 0, stdout: "[]", stderr: "" },
        { code: 0, stdout: "[]", stderr: "" },
      ];
      const { findings } = await MIGRATIONS_PHASE.run(runIn(root));
      const where = tool.calls.shift();
      expect([where?.command, ...(where?.args ?? [])]).toEqual(["mise", "where", SQUAWK_PIN]);
      expect(findings).toEqual([
        expect.objectContaining({
          path: "services/shop/.stackra/migrations/0001_orders.up.sql",
          line: 1,
          column: 14,
          rule: "adding-required-field",
          message: "adding a field (make it nullable) [app migrations]",
          adr: "0159",
        }),
      ]);
      // Squawk runs at the pin through mise, which may not download it (STA-3278 review, M2).
      for (const call of tool.calls) {
        expect([call.command, ...call.args.slice(0, 4)]).toEqual([
          "mise",
          "exec",
          SQUAWK_PIN,
          "--",
          "squawk",
        ]);
        expect(call.env).toEqual({ MISE_AUTO_INSTALL: "0", MISE_EXEC_AUTO_INSTALL: "0" });
      }
      const groups = tool.calls.map((call) =>
        call.args
          .slice(4)
          .filter((arg) => !arg.startsWith("--pg") && !["--reporter", "json"].includes(arg)),
      );
      const shared = [
        "--exclude=prefer-robust-stmts",
        "--exclude=prefer-text-field",
        "--exclude=ban-char-field",
        "--exclude=prefer-bigint-over-int",
        "--exclude=require-lock-timeout",
        "--exclude=require-statement-timeout",
      ];
      expect(groups).toEqual([
        [
          ...shared,
          "--assume-in-transaction",
          "services/shop/.stackra/migrations/0001_orders.up.sql",
        ],
        [...shared, "services/shop/.stackra/migrations/0002_orders_index.up.sql"],
        [
          ...shared,
          "--exclude=ban-drop-not-null",
          "--exclude=ban-drop-constraint",
          "--assume-in-transaction",
          "services/shop/.stackra/migrations/0003_audit.up.sql",
        ],
      ]);
    });

    it("skips without compiled migrations and fails on output it cannot read", async () => {
      expect((await MIGRATIONS_PHASE.run(runIn())).skipped).toBe("no compiled migrations");
      const root = repo({ ".stackra/migrations/0001_a.up.sql": "NOT SQL;\n" });
      tool.outputs = [
        { code: 0, stdout: "/opt/squawk\n", stderr: "" },
        { code: 2, stdout: "panic", stderr: "" },
      ];
      expect((await MIGRATIONS_PHASE.run(runIn(root))).findings.map((f) => f.rule)).toEqual([
        "exit",
      ]);
      // mise is there but lacks the pinned release, and no squawk is on PATH: not installed, with the install command.
      tool.outputs = [{ code: 1, stdout: "", stderr: "not installed" }, undefined];
      expect(await MIGRATIONS_PHASE.run(runIn(root))).toEqual({
        findings: [],
        skipped: `not installed (mise install ${SQUAWK_PIN})`,
        notInstalled: true,
      });
      expect(tool.calls.at(-1)?.command).toBe("squawk");
      // Without mise at all, a squawk on PATH runs.
      tool.calls = [];
      tool.outputs = [undefined, { code: 0, stdout: "[]", stderr: "" }];
      expect(await MIGRATIONS_PHASE.run(runIn(root))).toEqual({ findings: [] });
      expect(tool.calls.map((call) => call.command)).toEqual(["mise", "squawk"]);
    });
  });
});
