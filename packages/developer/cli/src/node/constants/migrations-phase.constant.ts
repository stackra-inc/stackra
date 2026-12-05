/**
 * Stackra file contract:
 * Purpose: `MIGRATIONS_PHASE`, `stackra check`'s migration lint: Squawk over the SQL gen compiled into each member's
 *          `.stackra/migrations/*.up.sql` (and the root's), one finding per violation at its file, line and column.
 *          The files are split into Squawk's four runs by `squawkGroups` (inside or outside a transaction; the app's
 *          own or a framework migration). Every run takes the house exclusions (`--exclude=…` below: no
 *          `IF NOT EXISTS`, varchar and char(3) columns, integer counters, and the lock and statement timeouts gen's
 *          runner sets) at `--pg-version=18.0`. It replaces the "Migration lint (Squawk)" shell step of an app's
 *          hand-written CI, so the rules live in the CLI and change with its version.
 * Boundary: reads the compiled files and starts squawk with `--reporter json` through `runCaptured`. The files exist
 *           only after gen wrote `.stackra/` (the `gen` task turbo runs before typecheck, build and test), so the phase
 *           runs after `build`; with none it is skipped ("no compiled migrations"). Skipped when squawk is not
 *           installed (fails closed in CI: mise.toml pins it). A compiled migration is gitignored, so it is never one of
 *           `--affected`'s changed files and `runCheck` drops its findings there: the Quality Gate runs without
 *           `--affected`.
 * Runtime: node
 * Governing contract: ADR 0159 (decision 3); ADR 0019; the CI/CD ownership design of 2026-12-04 (STA-3278).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import type { Finding } from "@stackra/repo-checks/node";

import { NOT_INSTALLED_OUTCOME } from "#node/constants/not-installed-outcome.constant";
import { exitFinding } from "#node/functions/exit-finding.function";
import { runCaptured } from "#node/functions/run-captured.function";
import { squawkGroups } from "#node/functions/squawk-groups.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import { workspaceMembers } from "#node/functions/workspace-members.function";
import type { CheckPhase } from "#node/types/check-phase.type";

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
    for (const group of groups) {
      const output = await runCaptured(
        "squawk",
        [...SHARED_FLAGS, ...group.flags, ...group.files],
        root,
      );
      if (output === undefined) return NOT_INSTALLED_OUTCOME;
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
