/**
 * Stackra file contract:
 * Purpose: `GatesCommand`, `stackra gates`: the gates every run of a Stackra app must pass (validate's phases, the
 *          no-bypass imports, `stackra gen --check` and the board checker with zero findings), run as one command and
 *          written to `.stackra/gates.json`; `stackra gates --verify` exits 0 only when that report is green and made on
 *          the tree as it is now. Its flags are `stackra check`'s plus `--verify`. `--json`: the `GatesReport` (or,
 *          with `--verify`, `{ status, fresh }`).
 * Boundary: the body is `GATES_COMMAND`, unchanged; it writes only the report file.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3); ADR 0506 (`--json` data); STA-2924 (the shared `CheckOptionSet`);
 *                     STA-3633.
 */
import { Command, Option, Options, type CommandIo } from "@stackra/console";

import { GATES_COMMAND } from "#node/constants/gates-command.constant";
import { runCheckPreset } from "#node/functions/run-check-preset.function";
import { CheckOptionSet } from "#node/option-sets/check.option-set";
import type { CliCommand } from "#node/types/cli-command.type";

/** Runs the gates, or checks their last report. */
export class GatesCommand extends Command({
  name: "gates",
  description: GATES_COMMAND.summary,
  bin: true,
  examples: ["stackra gates", "stackra gates --verify", "stackra gates --json"],
}) {
  /** The body it runs, unchanged; every option the body reads is a field here. */
  static readonly body: CliCommand = GATES_COMMAND;

  /** The flags every check command shares. */
  @Options(CheckOptionSet)
  flags = new CheckOptionSet();

  /** Check the last report instead of running the gates. */
  @Option({
    description:
      "Run nothing: exit 0 only when .stackra/gates.json is green and was made on the tree as it is now",
  })
  verify = false;

  /** Runs the gates; the exit code is 1 unless they are green. */
  handle(io: CommandIo): Promise<number> {
    return runCheckPreset(io, GATES_COMMAND, this.flags, { verify: this.verify });
  }
}
