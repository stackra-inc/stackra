/**
 * Stackra file contract:
 * Purpose: `listCheckPhases(context, defaults)`, `stackra check --list` and the same flag on every check alias
 *          (`verify`, `code:check`, `code:fix`): the steps the command would run, read from `CHECK_PHASES` through
 *          the same `parseCheckOptions` the run uses, so `--only`, `--skip` and `--with-tests` select the same
 *          steps. Text is one row per step; `--format json` (or `--json`) is an array of `{ name, tool, adr, run }`,
 *          where `run` is the command that runs that step alone with the flags that change what it checks (`--fix`,
 *          `--affected`, `--base <ref>`, and `--allow-skip <phase>` on the row it names), so a row run as written does
 *          what the listed command would. This is how an app's CI reads the gate instead of copying it: one workflow
 *          step per row, or `stackra verify` for all.
 * Boundary: prints only; it runs no phase and starts no process. `--format github` prints the text rows.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 ("`check` and the CI gate are one definition"); ADR 0282
 *                     decision 3 (the CLI runs every check); front-door review of 2026-12-04 (L5).
 */
import { CHECK_PHASES } from "#node/constants/check-phases.constant";
import { showCommand } from "#node/front-door/functions/show-command.function";
import { parseCheckOptions } from "#node/functions/parse-check-options.function";
import type { CliContext } from "#node/types/cli-context.type";

/**
 * Prints the selected steps and resolves 0.
 *
 * @param context - the check command's context (its parsed flags and io).
 * @param defaults - the alias's presets, as `runCheck` takes them.
 * @throws CliUsageError when a phase or format is unknown, as the run itself would.
 * @example
 * await listCheckPhases(context, { withTests: true }); // `stackra verify --list`
 */
export async function listCheckPhases(
  context: CliContext,
  defaults: Parameters<typeof parseCheckOptions>[1],
): Promise<number> {
  const options = parseCheckOptions(context.values, defaults);
  // The flags that change what a step checks travel with its row; `--keep-going` and `--format` do not (one step).
  const scope = [
    ...(options.fix ? ["--fix"] : []),
    ...(options.affected ? ["--affected"] : []),
    ...(options.base === undefined ? [] : ["--base", options.base]),
  ];
  const steps = CHECK_PHASES.filter(({ name }) => options.phases.includes(name)).map((phase) => ({
    name: phase.name,
    tool: phase.tool,
    adr: phase.adr,
    // `--only test` runs the test phase too (`parseCheckOptions` keeps a phase `--only` names), so no extra flag.
    // `showCommand` quotes a word a shell would split (a `--base` ref with a space), without its "$ " prompt.
    // `--allow-skip` travels only to the rows it names, so CI's run of that row may still skip a missing tool.
    run: showCommand("stackra", [
      "check",
      "--only",
      phase.name,
      ...scope,
      ...(options.allowSkip.includes(phase.name) ? ["--allow-skip", phase.name] : []),
    ]).slice(2),
  }));
  if (options.format === "json") {
    context.io.out(`${JSON.stringify(steps, null, 2)}\n`);
    return 0;
  }
  const width = Math.max(0, ...steps.map((step) => step.name.length)) + 2;
  const toolWidth = Math.max(0, ...steps.map((step) => step.tool.length)) + 2;
  for (const step of steps)
    context.io.out(`${step.name.padEnd(width)}${step.tool.padEnd(toolWidth)}${step.run}\n`);
  return 0;
}
