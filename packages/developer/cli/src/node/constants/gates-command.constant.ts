/**
 * Stackra file contract:
 * Purpose: `GATES_COMMAND`, the body of `stackra gates`: the gates a run of a Stackra app cannot finish without
 *          (`GATES_PHASES`: validate's phases, the no-bypass imports, `stackra gen --check`, the board checker with
 *          zero findings) as one command CI and agents run, writing `.stackra/gates.json`; `--verify` checks that
 *          report instead (green, and made on the tree as it is now). It takes the flags of `stackra check`.
 * Boundary: builds the command definition only; `runGates` does the work.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); STA-3633.
 */
import { GATES_PHASES } from "#node/constants/gates-phases.constant";
import { checkCommand } from "#node/functions/check-command.function";
import { runGates } from "#node/functions/run-gates.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** The check flags and `--list`, from the shared check definition. */
const CHECK = checkCommand(
  "gates",
  "Run the gates every Stackra run must pass (validate, no-bypass imports, gen --check, design check) and write .stackra/gates.json; --verify checks that report",
  { only: GATES_PHASES },
);

/** The `stackra gates` command. */
export const GATES_COMMAND: CliCommand = {
  ...CHECK,
  usage: `${CHECK.usage} [--verify]`,
  options: { ...CHECK.options, verify: { type: "boolean" } },
  // `--list` prints the gate's steps, as every check command does; otherwise the gates run.
  run: (context) => (context.values["list"] === true ? CHECK.run(context) : runGates(context)),
};
