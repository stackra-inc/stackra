/**
 * Stackra file contract:
 * Purpose: `runCheckPreset(io, body, flags, extra?)`, runs a check body (`stackra check` or a preset) with the shared
 *          check flags and the command's own (`validate --repository`), through `runBody`. Under `--json`, `--list`
 *          is the array of steps the body printed (`listCheckPhases`); a check run is the data it reports.
 * Boundary: no logic of its own: `checkValues` names the flags, `runBody` runs the body.
 * Runtime: node
 * Governing contract: ADR 0500 (decision 7); STA-2883; STA-2924; amendment 2026-12-04 item A45 (`--list`).
 */
import type { CommandIo } from "@stackra/console";

import { checkValues } from "#node/functions/check-values.function";
import { runBody } from "#node/functions/run-body.function";
import type { CheckOptionSet } from "#node/option-sets/check.option-set";
import type { CliCommand } from "#node/types/cli-command.type";

/**
 * The exit code of `body` run with `flags`.
 *
 * @example
 * return runCheckPreset(io, BODY, this.flags);
 */
export function runCheckPreset(
  io: CommandIo,
  body: CliCommand,
  flags: CheckOptionSet,
  extra: Readonly<Record<string, string | boolean | undefined>> = {},
): Promise<number> {
  return runBody(io, body, {
    values: { ...checkValues(flags, io.json), ...extra },
    // `--list --json` prints the steps as one JSON array; `runBody` falls back to the lines when it is not one.
    ...(flags.list ? { toData: (output: string) => JSON.parse(output) as unknown } : {}),
  });
}
