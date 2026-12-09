/**
 * Stackra file contract:
 * Purpose: `ErrorRatchetCommand`, `stackra error-ratchet [--write]`: the ADR 0232 guard of `pnpm validate`. It counts
 *          the `no-raw-throw` and `no-silent-catch` sites of every workspace member with oxlint and holds each member to
 *          `tools/scripts/error-ratchet.baseline.yaml`: a member above its baseline (a new raw throw or silent catch) or
 *          below it (a fix that did not lower the baseline) is a failed checklist row, and so is an entry raised above
 *          the one on `origin/main`. `--write` lowers the baseline to the current counts and never raises it; with no
 *          baseline yet it seeds one (the first run only).
 * Boundary: reads the workspace and the baseline, starts oxlint once; writes only the baseline, with `--write`. In an
 *           app made by `stackra create`, which has no house plugin source or no oxlint, it skips with a note and
 *           exits 0. A run oxlint could not finish is one finding, never a pass.
 * Runtime: node
 * Governing contract: ADR 0232 (decision 3; enforcement amendment of 2026-12-09); ADR 0506 (`--json` data);
 *                     STA-3950; STA-3959.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { Command, Option, type CommandIo } from "@stackra/console";
import { stringify } from "yaml";

import { ERROR_RATCHET_BASELINE_FILE } from "#node/error-ratchet/constants/error-ratchet-baseline-file.constant";
import { countErrorSites } from "#node/error-ratchet/functions/count-error-sites.function";
import { errorRatchetFindings } from "#node/error-ratchet/functions/error-ratchet-findings.function";
import { loweredErrorBaseline } from "#node/error-ratchet/functions/lowered-error-baseline.function";
import { readErrorBaseline } from "#node/error-ratchet/functions/read-error-baseline.function";
import { targetErrorBaseline } from "#node/error-ratchet/functions/target-error-baseline.function";
import { reportFindings } from "#node/functions/report-findings.function";
import { reportSkipped } from "#node/functions/report-skipped.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** Why a checkout without the house plugin source or oxlint skips the ratchet. */
const SKIPPED =
  "skipped: the error ratchet runs the house lint plugin from its source with oxlint, and this checkout has neither";

/** The leading comment block a seeded baseline gets (a lowered one keeps the file's own). */
const HEADER = [
  "# Stackra file contract:",
  "# Purpose: the committed baseline of `stackra error-ratchet` (ADR 0232 enforcement amendment of 2026-12-09,",
  "#          STA-3950): per rule, each member and the raw throws or silent catches it still holds. A member not",
  "#          listed holds none. `pnpm validate` fails a member above or below its number, and a raise above",
  "#          origin/main. Lower it with `stackra error-ratchet --write` in the same change as the fix; never raise",
  "#          it (STA-3959 burns it down).",
  "# Owner: release-operations · Secrets: forbidden",
  "",
].join("\n");

/** Holds each member's raw throws and silent catches to the committed baseline. */
export class ErrorRatchetCommand extends Command({
  name: "error-ratchet",
  description:
    "Fail when a member has more (or fewer) raw throws or silent catches than its baseline; --write lowers it",
  bin: true,
}) {
  /** Lower the baseline to the current counts (seed it when there is none) instead of checking it. */
  @Option({ description: "Lower the baseline to the current counts; never raises it" })
  write = false;

  /** Counts the sites, then checks or lowers the baseline. */
  async handle(io: CommandIo): Promise<number> {
    const root = workspaceRoot(io.cwd);
    const result = await countErrorSites(root);
    if (result === undefined) return reportSkipped(io, SKIPPED);
    if ("failed" in result)
      return reportFindings(io, [{ dir: "", text: `error-ratchet: ${result.failed}` }], "");
    const baseline = readErrorBaseline(root);
    if (this.write) {
      const file = join(root, ERROR_RATCHET_BASELINE_FILE);
      // Keeps the file's own leading comment block (its contract docblock) above the lowered data.
      const header = existsSync(file)
        ? (readFileSync(file, "utf8").match(/^(?:#.*\n)*/)?.[0] ?? HEADER)
        : HEADER;
      writeFileSync(file, header + stringify(loweredErrorBaseline(result.counts, baseline)));
      io.output.success(`wrote ${ERROR_RATCHET_BASELINE_FILE}`);
      return 0;
    }
    return reportFindings(
      io,
      errorRatchetFindings(result.counts, baseline ?? {}, targetErrorBaseline(root)),
      "no member is off its raw-throw or silent-catch baseline",
    );
  }
}
