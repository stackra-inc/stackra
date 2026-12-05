/**
 * Stackra file contract:
 * Purpose: `TIERS_PHASE`, `stackra check`'s test-tier wiring: no member's integration tests are skipped in silence. turbo
 *          runs a task only in the members that define it, so a member with integration tests (`intTierReason`) and
 *          no `test:int` script would never run them, gen's tenant-isolation test included; and without a `test:int`
 *          task in `turbo.jsonc` (or `turbo.json`) no member's would. One finding per gap, each naming the fix.
 *          Was the `tiers` check of the template's `.github/scripts/preview-gate.mjs` (`test-tiers.mjs`). Its three
 *          checks of the workflow file's text (`ci.yml` has a unit and an integration step) and of the root `test`
 *          and `test:int` scripts are gone: the generated Quality Gate runs `stackra check --with-tests`, whose
 *          `test` and `test-int` phases call turbo directly, and `stackra gen --check` holds the workflow to that.
 * Boundary: reads the tracked files (`git ls-files`), the members' package.json and model files and the turbo config;
 *           runs no test and edits nothing. Skipped when git is not installed (fails closed in CI).
 * Runtime: node
 * Governing contract: ADR 0182 (decision 1: the test tiers); ADR 0239 (decision 1); the CI/CD ownership design of
 *                     2026-12-04 (STA-3278).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import type { Finding } from "@stackra/repo-checks/node";

import { NOT_INSTALLED_OUTCOME } from "#node/constants/not-installed-outcome.constant";
import { exitFinding } from "#node/functions/exit-finding.function";
import { intTierReason } from "#node/functions/int-tier-reason.function";
import { runCaptured } from "#node/functions/run-captured.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import { workspaceMembers } from "#node/functions/workspace-members.function";
import type { CheckPhase } from "#node/types/check-phase.type";

/** A `test:int` task in a turbo config: its key opening an object. */
const TURBO_TASK = /"test:int"\s*:\s*\{/;

/** The turbo configs turbo reads, in the order it prefers them. */
const TURBO_CONFIGS = ["turbo.jsonc", "turbo.json"];

/** The `tiers` phase. */
export const TIERS_PHASE: CheckPhase = {
  name: "tiers",
  tool: "test-tiers",
  adr: "0182",
  async run({ root }) {
    if (!existsSync(join(root, "pnpm-workspace.yaml")))
      return { findings: [], skipped: "no pnpm-workspace.yaml" };
    const listed = await runCaptured("git", ["ls-files", "-z"], root);
    if (listed === undefined) return NOT_INSTALLED_OUTCOME;
    if (listed.code !== 0) return { findings: [exitFinding(TIERS_PHASE, listed)] };
    const tracked = listed.stdout.split("\0").filter(Boolean);
    const findings: Finding[] = [];
    let anyIntTests = false;
    for (const folder of workspaceMembers(root)) {
      // POSIX separators, as git prints them, whatever the platform.
      const member = relative(root, folder).split(sep).join("/");
      const manifestPath = join(folder, "package.json");
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Parameters<
        typeof intTierReason
      >[0]["manifest"] & { readonly scripts?: Readonly<Record<string, string>> };
      const reason = intTierReason({
        files: tracked
          .filter((file) => file.startsWith(`${member}/`))
          .map((file) => file.slice(member.length + 1)),
        manifest,
        read: (file) => readFileSync(join(folder, file), "utf8"),
      });
      if (reason === undefined) continue;
      anyIntTests = true;
      if (manifest.scripts?.["test:int"] === undefined)
        findings.push(
          toolFinding(TIERS_PHASE, {
            rule: "int-script-missing",
            path: `${member}/package.json`,
            message: `no \`test:int\` script although ${reason}, so turbo never runs its integration tests; add "test:int": "stackra test --tier int"`,
          }),
        );
    }
    const turbo = TURBO_CONFIGS.find((file) => existsSync(join(root, file)));
    if (
      anyIntTests &&
      (turbo === undefined || !TURBO_TASK.test(readFileSync(join(root, turbo), "utf8")))
    )
      findings.push(
        toolFinding(TIERS_PHASE, {
          rule: "int-task-missing",
          path: turbo ?? "turbo.jsonc",
          message:
            'no `test:int` task, so no member\'s integration tests run; add one that depends on "gen" (ADR 0182)',
        }),
      );
    return { findings };
  },
};
