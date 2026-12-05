/**
 * Stackra file contract:
 * Purpose: `MIGRATIONS_PHASE`, `stackra check`'s migration lint: Squawk over the SQL gen compiled into each member's
 *          `.stackra/migrations/*.up.sql` (and the root's), one finding per violation at its file, line and column.
 *          The files are split into Squawk's four runs by `squawkGroups` (inside or outside a transaction; the app's
 *          own or a framework migration). Every run takes the house exclusions (`--exclude=…` below: no
 *          `IF NOT EXISTS`, varchar and char(3) columns, integer counters, and the lock and statement timeouts gen's
 *          runner sets) at `--pg-version=18.0`. It replaces the "Migration lint (Squawk)" shell step of an app's
 *          hand-written CI, so the rules live in the CLI and change with its version.
 *          Squawk runs at `SQUAWK_PIN` (2.71.0, the release the template's gate ran), through
 *          `mise exec github:sbdchd/squawk@2.71.0 -- squawk` with mise's auto-install off when `mise where` finds that
 *          release installed (its exit code, not its wording, decides), so CI (whose generated
 *          workflow installs that pin) and a terminal lint with the same rules whether or not the app's mise.toml pins
 *          Squawk, and a run never downloads a tool. Without mise, a `squawk` on PATH runs instead. When neither has
 *          it, the phase is "not installed" with the exact install command: a skip on a developer machine, a failure
 *          in CI.
 * Boundary: reads the compiled files and starts squawk with `--reporter json` through `runCaptured`. The files exist
 *           only after gen wrote `.stackra/` (the `gen` task turbo runs before typecheck, build and test), so the phase
 *           runs after `build`; with none it is skipped ("no compiled migrations"). Skipped when no Squawk can run
 *           (fails closed in CI, whose generated workflow installs the pin). A compiled migration is gitignored, so it is never one of
 *           `--affected`'s changed files and `runCheck` drops its findings there: the Quality Gate runs without
 *           `--affected`.
 * Runtime: node
 * Governing contract: ADR 0159 (decision 3); ADR 0019; the CI/CD ownership design of 2026-12-04 (STA-3278); its review
 *                     (M2: Squawk pinned).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import type { Finding } from "@stackra/repo-checks/node";

import { SQUAWK_PIN } from "@stackra/runway";

import { exitFinding } from "#node/functions/exit-finding.function";
import { runCaptured } from "#node/functions/run-captured.function";
import { squawkGroups } from "#node/functions/squawk-groups.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import { workspaceMembers } from "#node/functions/workspace-members.function";
import type { CheckPhase } from "#node/types/check-phase.type";
import type { PhaseOutcome } from "#node/types/phase-outcome.type";
import type { ToolOutput } from "#node/types/tool-output.type";

/**
 * The flags every Squawk run takes: the Postgres version gen targets and the rules the house decided against
 * (robust `IF NOT EXISTS` statements, text over varchar, char fields, bigint over int, and the lock and statement
 * timeouts, which gen's migration runner sets for the whole run).
 */
const SHARED_FLAGS = [
  "--pg-version=18.0",
  "--exclude=prefer-robust-stmts",
  "--exclude=prefer-text-field",
  "--exclude=ban-char-field",
  "--exclude=prefer-bigint-over-int",
  "--exclude=require-lock-timeout",
  "--exclude=require-statement-timeout",
  "--reporter",
  "json",
];

/** The fields of one Squawk JSON violation the phase reads (`line` and `column` count from 0). */
type Violation = {
  readonly file?: string;
  readonly line?: number;
  readonly column?: number;
  readonly message?: string;
  readonly help?: string | null;
  readonly rule_name?: string;
};

/** mise's switches for the Squawk run: use what is installed, never download. */
const NO_INSTALL = { MISE_AUTO_INSTALL: "0", MISE_EXEC_AUTO_INSTALL: "0" };

/** The phase's outcome when no Squawk can run: the typed mark, with the command that installs the pinned one. */
const SQUAWK_MISSING: PhaseOutcome = Object.freeze({
  findings: Object.freeze([]),
  skipped: `not installed (mise install ${SQUAWK_PIN})`,
  notInstalled: true,
});

/**
 * Whether mise is there and holds the pinned Squawk: `mise where <spec>` exits 0 with the install folder, and non-zero
 * when that release is not installed. The exit code is the signal, never mise's wording.
 */
async function pinInstalled(root: string): Promise<boolean> {
  const where = await runCaptured("mise", ["where", SQUAWK_PIN], root, undefined, NO_INSTALL);
  return where?.code === 0;
}

/** One Squawk run: the pinned release through mise when `viaMise`, else a `squawk` on PATH; `undefined` if none runs. */
function squawk(
  args: readonly string[],
  root: string,
  viaMise: boolean,
): Promise<ToolOutput | undefined> {
  return viaMise
    ? runCaptured(
        "mise",
        ["exec", SQUAWK_PIN, "--", "squawk", ...args],
        root,
        undefined,
        NO_INSTALL,
      )
    : runCaptured("squawk", args, root);
}

/** The compiled migrations of the workspace at `root`, repository-relative, sorted. */
function compiledMigrations(root: string): string[] {
  const folders = existsSync(join(root, "pnpm-workspace.yaml"))
    ? [root, ...workspaceMembers(root)]
    : [root];
  const files: string[] = [];
  for (const folder of folders) {
    const migrations = join(folder, ".stackra", "migrations");
    if (!existsSync(migrations)) continue;
    for (const name of readdirSync(migrations))
      if (name.endsWith(".up.sql"))
        files.push(relative(root, join(migrations, name)).split(sep).join("/"));
  }
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return files.sort();
}

/** The `migrations` phase. */
export const MIGRATIONS_PHASE: CheckPhase = {
  name: "migrations",
  tool: "squawk",
  adr: "0159",
  async run({ root }) {
    const compiled = compiledMigrations(root);
    if (compiled.length === 0) return { findings: [], skipped: "no compiled migrations" };
    const groups = squawkGroups(compiled, (file) =>
      readFileSync(join(root, file), "utf8").split("\n", 2),
    );
    const findings: Finding[] = [];
    // Asked once per run: every group then runs the same Squawk.
    const viaMise = await pinInstalled(root);
    for (const group of groups) {
      const output = await squawk([...SHARED_FLAGS, ...group.flags, ...group.files], root, viaMise);
      if (output === undefined) return SQUAWK_MISSING;
      let violations: readonly Violation[];
      try {
        violations = JSON.parse(output.stdout || "[]") as readonly Violation[];
      } catch {
        findings.push(exitFinding(MIGRATIONS_PHASE, output));
        continue;
      }
      for (const violation of violations)
        findings.push(
          toolFinding(MIGRATIONS_PHASE, {
            rule: violation.rule_name ?? "squawk",
            path:
              violation.file === undefined
                ? "."
                : relative(root, join(root, violation.file)).split(sep).join("/"),
            line: violation.line === undefined ? null : violation.line + 1,
            column: violation.column === undefined ? null : violation.column + 1,
            message: `${violation.message ?? "violation"}${violation.help ? ` (${violation.help})` : ""} [${group.name} migrations]`,
          }),
        );
      // Squawk failed without naming a violation (a file it could not parse is reported as one, so this is rarer).
      if (output.code !== 0 && violations.length === 0)
        findings.push(exitFinding(MIGRATIONS_PHASE, output));
    }
    return { findings };
  },
};
