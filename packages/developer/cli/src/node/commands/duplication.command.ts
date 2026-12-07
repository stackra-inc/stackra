/**
 * Stackra file contract:
 * Purpose: `DuplicationCommand`, `stackra duplication [--update]`: the copy-paste ratchet of `pnpm validate`
 *          (rule-gap B-9, stackra-235): runs jscpd per member over its `src/` (tests apart) and fails when a member's
 *          source percentage rises above `BASELINE_PATH`, or above `newMemberCap` with no row; each such member is a
 *          failed checklist row (the findings are the `--json` data) and any exits 1. `--update` rewrites the baseline
 *          from the current tree, keeping its leading comment block (was `tools/scripts/duplication.mjs`). jscpd is
 *          looked for first (`jscpdBin`): an app made by `stackra create` does not install it, so there both forms
 *          skip with a note that says how to add it and exit 0; in the Stackra core repository, which installs it,
 *          a missing binary is one clear error line and exit 1, never a spawn crash (STA-3462, R4).
 * Boundary: writes only the baseline (with `--update`); writes nothing when jscpd is missing.
 * Runtime: node
 * Governing contract: rule-gap B-9 (notes handover/testing/rule-gap-list.md); ADR 0022 (tests beside the code); ADR 0282
 *                     (decision 3); ADR 0506; STA-1966; STA-3462.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { Command, Option, type CommandIo } from "@stackra/console";
import { parse, stringify } from "yaml";

import { BASELINE_PATH } from "#node/duplication/constants/baseline-path.constant";
import { DEFAULT_SETTINGS } from "#node/duplication/constants/default-settings.constant";
import { baselineDocument } from "#node/duplication/functions/baseline-document.function";
import { jscpdBin } from "#node/duplication/functions/jscpd-bin.function";
import { measureMembers } from "#node/duplication/functions/measure-members.function";
import { ratchetFindings } from "#node/duplication/functions/ratchet-findings.function";
import type { DuplicationBaseline } from "#node/duplication/types/duplication-baseline.type";
import { checkoutKind } from "#node/functions/checkout-kind.function";
import { reportFindings } from "#node/functions/report-findings.function";
import { reportSkipped } from "#node/functions/report-skipped.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** Why an app without jscpd skips the ratchet, and how it turns it on. */
const APP_SKIP =
  "skipped: the copy-paste ratchet runs jscpd, which this app does not install; " +
  "add it with `pnpm add -D -w jscpd` to measure each member's duplication";

/** The core repository installs jscpd, so a missing binary means the install is incomplete. */
const CORE_MISSING =
  "jscpd is not installed (node_modules/.bin/jscpd): run `pnpm install` in the repository root";

/** Holds each member's `src/` duplication to its baseline. */
export class DuplicationCommand extends Command({
  name: "duplication",
  description:
    "Fail when a member's src/ duplication rises above its baseline; --update rewrites it",
  bin: true,
}) {
  /** Rewrite the baseline from the current tree instead of checking it. */
  @Option({ description: "Rewrite the baseline from the current tree" })
  update = false;

  /** Measures every member, then checks or rewrites the baseline; explains a missing jscpd instead. */
  async handle(io: CommandIo): Promise<number> {
    const root = workspaceRoot(io.cwd);
    if (!existsSync(jscpdBin(root))) {
      // An app opts into the ratchet by installing jscpd; in the core repository it is part of the install.
      if (checkoutKind(root) === "app") return reportSkipped(io, APP_SKIP);
      io.output.error(CORE_MISSING);
      return 1;
    }
    const file = join(root, BASELINE_PATH);
    const text = existsSync(file) ? readFileSync(file, "utf8") : "";
    const baseline = (parse(text) ?? {}) as DuplicationBaseline;
    const measured = measureMembers(root, baseline.minTokens ?? DEFAULT_SETTINGS.minTokens);
    if (this.update) {
      // Keeps the file's leading comment block (its contract docblock) above the regenerated data.
      const header = text.match(/^(?:#.*\n)*/)?.[0] ?? "";
      writeFileSync(file, header + stringify(baselineDocument(baseline, measured)));
      io.output.success(`wrote ${BASELINE_PATH}`);
      return 0;
    }
    return reportFindings(
      io,
      ratchetFindings(baseline, measured),
      "no member's duplication is above its baseline",
    );
  }
}
