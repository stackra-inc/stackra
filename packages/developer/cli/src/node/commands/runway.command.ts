/**
 * Stackra file contract:
 * Purpose: `RunwayCommand`, `stackra runway <command>`: every Runway command (plan, deploy, promote, rollback, status,
 *          validate, drift, secrets, env) through the framework's one public command, as ADR 0529 decision 4 amended
 *          decides. It runs @stackra/runway's `RUNWAY_COMMANDS` on their own console with the run's raw tokens, so
 *          their options, exit codes and `--json` envelopes are the `runway` binary's, byte for byte, plus the two
 *          Runway commands that need gen, which the CLI defines because Runway never imports gen: `workers:export`
 *          (ADR 0542) and `compose export` (`RunwayComposeExportCommand`, the Compose target's build-folder step,
 *          STA-3273).
 * Boundary: a passthrough; it parses nothing itself and writes only through the run's streams. The `runway` binary
 *           stays as an alias for one minor release (STA-2214), then goes; it has no `compose export`.
 * Runtime: node
 * Governing contract: ADR 0529 (decision 4, amended 2026-11-06); ADR 0506 (decision 8); ADR 0500 (decision 1);
 *                     ADR 0542 (decision 2); ADR 0352 (gen is Runway's build step); STA-3273.
 */
import { Command, createConsole, type CommandIo } from "@stackra/console";
import { nodePorts } from "@stackra/console/node";
import { RUNWAY_COMMANDS } from "@stackra/runway/node";

import { RunwayComposeExportCommand } from "#node/commands/runway-compose-export.command";
import { RunwayWorkersExportCommand } from "#node/commands/runway-workers-export.command";
import { cliVersion } from "#node/functions/cli-version.function";

/** `stackra runway <command>`: Runway's commands under the framework command. */
export class RunwayCommand extends Command({
  name: "runway",
  bin: true,
  description:
    "Runway's commands: plan, deploy, promote, rollback, status, validate, drift, secrets, env, workers:export, compose (`stackra runway help [command]`)",
  examples: [
    "stackra runway help",
    "stackra runway help deploy",
    "stackra runway plan --env staging",
    "stackra runway status --json",
  ],
  passthrough: true,
}) {
  /** Runs the Runway command line in the raw tokens; the exit code is that command's own. */
  async handle(io: CommandIo): Promise<number> {
    // A passthrough gets its tokens as typed (`--json` included); only `--help` stays with the outer console, so
    // Runway's own help is `stackra runway help [command]`.
    return createConsole({
      name: "stackra runway",
      version: cliVersion(),
      // Runway's commands, plus gen's two exports: the Workers build and the build folder the Compose target starts from.
      commands: [...RUNWAY_COMMANDS, RunwayWorkersExportCommand, RunwayComposeExportCommand],
      requireCommand: true,
    }).run(io.rest, {
      ...nodePorts(),
      cwd: io.cwd,
      stdout: io.stdout,
      stderr: io.stderr,
      stdoutIsTTY: io.animate,
      stdinIsTTY: io.interactive,
    });
  }
}
