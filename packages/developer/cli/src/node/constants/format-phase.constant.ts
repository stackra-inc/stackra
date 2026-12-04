/**
 * Stackra file contract:
 * Purpose: `FORMAT_PHASE`, phase 2 of `stackra check`: oxfmt lists the files it would change (`--fix` writes them first),
 *          one fixable finding per file.
 * Boundary: starts oxfmt at the root over the affected files or the whole tree; skipped when oxfmt is not installed.
 *           The run always passes `--no-error-on-unmatched-pattern`, so a target with no file to check (every given
 *           file on oxfmt's ignore list) exits 0. Exit 2 is then a file oxfmt could not parse (oxfmt 0.71: "Error
 *           occurred when checking code style"): it fails the phase with an `exit` finding, next to any file it listed.
 * Runtime: node
 * Governing contract: ADR 0300 (published tooling presets); front-door review of 2026-12-04 (L4: exit 2 was a silent
 *                     pass).
 */
import { NOT_INSTALLED_OUTCOME } from "#node/constants/not-installed-outcome.constant";
import { exitFinding } from "#node/functions/exit-finding.function";
import { runCaptured } from "#node/functions/run-captured.function";
import { toolFinding } from "#node/functions/tool-finding.function";
import type { CheckPhase } from "#node/types/check-phase.type";

/** The `format` phase. */
export const FORMAT_PHASE: CheckPhase = {
  name: "format",
  tool: "oxfmt",
  adr: "0300",
  async run({ root, fix, files }) {
    if (files !== undefined && files.length === 0) return { findings: [] };
    const paths = [...(files ?? []), "--no-error-on-unmatched-pattern"];
    if (fix && (await runCaptured("oxfmt", ["--write", ...paths], root)) === undefined)
      return NOT_INSTALLED_OUTCOME;
    const output = await runCaptured("oxfmt", ["--list-different", ...paths], root);
    if (output === undefined) return NOT_INSTALLED_OUTCOME;
    if (output.code === 0) return { findings: [] };
    const listed = output.stdout
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((path) =>
        toolFinding(FORMAT_PHASE, {
          rule: "format",
          path,
          message: "not formatted; `stackra check --fix` or `oxfmt --write` formats it",
          fixable: true,
        }),
      );
    // Exit 1 with a list is the normal "not formatted" answer; anything else (exit 2, a parse error) also says why.
    if (output.code === 1 && listed.length > 0) return { findings: listed };
    return { findings: [...listed, exitFinding(FORMAT_PHASE, output)] };
  },
};
