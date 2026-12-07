/**
 * Stackra file contract:
 * Purpose: `SkillLicencesCommand`, `stackra skill-licences`: the agent skill and plugin licence check (STA-272). Each
 *          finding is a failed checklist row (the findings, as `{ dir: "", text }`, are the `--json` data) and any
 *          finding exits 1, or it prints the all-clear line (was `tools/scripts/skill-licences.mjs`). The licence
 *          record (`LICENCE_RECORD`) is required in the Stackra core repository; an app made by `stackra create`
 *          ships without one, so there the check skips with a note naming the file that turns it on, and runs in
 *          full once the app adds it (STA-3462, R4).
 * Boundary: reads the checkout; writes nothing.
 * Runtime: node
 * Governing contract: ADR 0174 (licence allow-list); ADR 0258 (agent skills); STA-272; ADR 0282 (decision 3);
 *                     ADR 0506; STA-1966; STA-3462.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import { Command, type CommandIo } from "@stackra/console";

import { checkoutKind } from "#node/functions/checkout-kind.function";
import { reportFindings } from "#node/functions/report-findings.function";
import { reportSkipped } from "#node/functions/report-skipped.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import { LICENCE_RECORD } from "#node/skill-licences/constants/licence-record.constant";
import { checkLicences } from "#node/skill-licences/functions/check-licences.function";

/** Why an app without a licence record skips, and how it opts in. */
const APP_SKIP =
  `skipped: this app has no ${LICENCE_RECORD}; add it (each skill and enabled plugin to its SPDX licence) ` +
  "to check the agent skills' licences";

/** Fails when an agent skill or enabled plugin lacks an allowed licence. */
export class SkillLicencesCommand extends Command({
  name: "skill-licences",
  description: "Fail when an agent skill or enabled plugin lacks an allowed licence",
  bin: true,
}) {
  /** Reports the licence findings; skips in an app that keeps no licence record. */
  async handle(io: CommandIo): Promise<number> {
    const root = workspaceRoot(io.cwd);
    // The core repository must keep the record (a missing one is a finding); an app opts in by adding it.
    if (!existsSync(join(root, LICENCE_RECORD)) && checkoutKind(root) === "app")
      return reportSkipped(io, APP_SKIP);
    // Each finding names its own skill or file, so it carries no folder.
    const findings = checkLicences(root).map((text) => ({ dir: "", text }));
    return reportFindings(
      io,
      findings,
      "every skill and enabled plugin carries an allowed licence",
    );
  }
}
