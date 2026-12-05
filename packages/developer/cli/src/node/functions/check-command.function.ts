/**
 * Stackra file contract:
 * Purpose: `checkCommand(name, summary, defaults)`, `stackra check` and the commands products already call that are
 *          check phases under another name (`validate`, `verify`, `code:check`, `code:fix`): each takes the same flags
 *          and runs `runCheck` with its own presets. With `--list` it prints the steps it would run instead
 *          (`listCheckPhases`), read from the same `CHECK_PHASES`, so an app's CI and `stackra check` share one
 *          definition of the gate.
 * Boundary: builds the command definition only; `runCheck` does the work.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); the quality-gate coverage audit of 2026-10-27 (commands products call
 *                     that the CLI did not register); amendment 2026-12-04 item A45 (check and CI, one definition).
 */
import { listCheckPhases } from "#node/front-door/functions/list-check-phases.function";
import { runCheck } from "#node/functions/run-check.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** The flags every check command takes. */
const OPTIONS: NonNullable<CliCommand["options"]> = {
  fix: { type: "boolean" },
  affected: { type: "boolean" },
  only: { type: "string" },
  skip: { type: "string" },
  format: { type: "string" },
  base: { type: "string" },
  "with-tests": { type: "boolean" },
  "keep-going": { type: "boolean" },
  // A45: print the steps (one `CHECK_PHASES` definition) instead of running them, so CI reads the gate, not a copy.
  list: { type: "boolean" },
  // The console's usual spelling of `--format json`: a passthrough command parses its own flags, so it is declared here.
  json: { type: "boolean" },
  // In CI a phase whose tool is missing fails; this names the phases that may be skipped instead.
  "allow-skip": { type: "string" },
  // Behave as in CI on a laptop: missing tools fail, and the CI-only phases (the dependency scan) run.
  ci: { type: "boolean" },
};

/** The flag synopsis shared by the check commands. */
const FLAGS =
  "[--fix] [--affected] [--only <phase,…>] [--skip <phase,…>] [--format text|json|github] [--json] [--base <ref>] [--with-tests] [--keep-going] [--allow-skip <phase,…>] [--ci] [--list]";

/**
 * A check command.
 *
 * @param name - the command name.
 * @param summary - its line in `stackra --help`.
 * @param defaults - the phases (`only`), `fix` and `withTests` it presets; flags on the command line win.
 * @example
 * checkCommand("code:fix", "Format and lint with fixes", { only: ["format", "lint"], fix: true });
 */
export function checkCommand(
  name: string,
  summary: string,
  defaults: Parameters<typeof runCheck>[1] = {},
): CliCommand {
  return {
    name,
    summary,
    usage: `stackra ${name} ${FLAGS}`,
    options: OPTIONS,
    run: (context) =>
      context.values["list"] === true
        ? listCheckPhases(context, defaults)
        : runCheck(context, defaults),
  };
}
