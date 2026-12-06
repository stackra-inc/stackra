/**
 * Stackra file contract:
 * Purpose: `RUNWAY_RUN_PROGRAM_CODEMOD`, 0.10.0: runway's `runCommand` is renamed `runProgram`.
 * Boundary: data only. A note with its manual step: the source codemod engines (ast-grep, ts-morph) are not shipped
 *           yet, so `stackra upgrade` prints this and a person makes the change.
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset c4348cd.
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** runCommand of @stackra/runway/node is renamed runProgram. */
export const RUNWAY_RUN_PROGRAM_CODEMOD: UpgradeCodemod = {
  id: "runway-run-program",
  version: "0.10.0",
  title: "runCommand of @stackra/runway/node is renamed runProgram",
  note: "Runway's child-process helper is runProgram, so runCommand is @stackra/console's alone (ADR 0294 decisions 15 and 23). Behaviour is unchanged. Rename each import of runCommand from @stackra/runway/node to runProgram, with its uses; @stackra/console's runCommand stays as it is.",
  source: "c4348cd, STA-2040",
};
