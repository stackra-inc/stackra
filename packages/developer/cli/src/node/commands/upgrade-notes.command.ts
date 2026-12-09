/**
 * Stackra file contract:
 * Purpose: `UpgradeNotesCommand`, `stackra upgrade-notes [--from <version>] [--to <version>] [--registry <origin>]`:
 *          prints the upgrade note of every release line between two versions, oldest first, as `stackra upgrade`
 *          prints them after its install. `--from` defaults to the app's oldest `@stackra/*` pin, `--to` to the latest
 *          release on the app's registry (`latestStackraVersion`). The `--json` data is the notes, each with its line,
 *          release, title, summary, page and text. Exit 0; 2 on a usage error (an inexact version, `--from` newer than
 *          `--to`, nothing pinned and no `--from`).
 * Boundary: reads the notes folders (`upgradeNotesFolders`) and the pin files, and the registry only for the default
 *           `--to`; writes nothing. A line this CLI holds no copy of is named with its public page. The launcher never
 *           hands this command to the app's own (older) CLI (`delegateToAppCli`).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5: a note for each breaking release); ADR 0453
 *                     (decision 10); STA-145.
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { registryOrigin } from "#node/functions/registry-origin.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import { UPGRADE_VERSION_PATTERN } from "#node/upgrade/constants/upgrade-version-pattern.constant";
import { compareUpgradeVersions } from "#node/upgrade/functions/compare-upgrade-versions.function";
import { latestStackraVersion } from "#node/upgrade/functions/latest-stackra-version.function";
import { printUpgradeNotes } from "#node/upgrade/functions/print-upgrade-notes.function";
import { readStackraPins } from "#node/upgrade/functions/read-stackra-pins.function";
import { readUpgradeNotes } from "#node/upgrade/functions/read-upgrade-notes.function";
import { upgradeNotesFolders } from "#node/upgrade/functions/upgrade-notes-folders.function";

/** Prints the upgrade notes between two versions. */
export class UpgradeNotesCommand extends Command({
  name: "upgrade-notes",
  description: "Print the upgrade notes of every release between two versions",
  bin: true,
  examples: [
    "stackra upgrade-notes",
    "stackra upgrade-notes --from 0.35.0 --to 0.37.0",
    "stackra upgrade-notes --to 0.37.0 --json",
  ],
}) {
  /** The version the app is on. */
  @Option({ description: "The version the app is on (default: its oldest @stackra/* pin)" })
  @Str
  from?: string;

  /** The version it moves to. */
  @Option({
    description: "The version to move to (default: the latest release on the app's registry)",
  })
  @Str
  to?: string;

  /** The registry origin. */
  @Option({ description: "The registry origin (default: the workspace's registry setting)" })
  @Str
  registry?: string;

  /**
   * Prints the notes; resolves with the exit code.
   *
   * @throws CliUsageError when a version is not exact, `--from` is newer than `--to`, or nothing is pinned and no
   *         `--from` is given.
   * @throws CommandError when no `--to` is given and the registry names no release.
   */
  async handle(io: CommandIo): Promise<number> {
    const root = workspaceRoot(io.cwd);
    for (const [flag, version] of [
      ["--from", this.from],
      ["--to", this.to],
    ] as const)
      if (version !== undefined && !UPGRADE_VERSION_PATTERN.test(version))
        throw new CliUsageError(`${flag} must be an exact version such as 0.37.0, not ${version}`);
    const from =
      this.from ??
      readStackraPins(root)
        .map((pin) => pin.version)
        .filter((version) => UPGRADE_VERSION_PATTERN.test(version))
        .toSorted(compareUpgradeVersions)
        .at(0);
    if (from === undefined)
      throw new CliUsageError(
        "no @stackra/* version is pinned in this workspace (package.json or pnpm-workspace.yaml): pass --from",
      );
    const to =
      this.to ??
      (await latestStackraVersion({
        origin: registryOrigin(root, this.registry),
        token: process.env["STACKRA_LICENCE_TOKEN"] || undefined,
      }));
    if (compareUpgradeVersions(from, to) > 0)
      throw new CliUsageError(`--from ${from} is newer than --to ${to}`);
    const notes = readUpgradeNotes(upgradeNotesFolders(root), from, to);
    if (io.json) io.output.json({ from, to, notes });
    else {
      io.output.title(`Upgrade notes ${from} → ${to}`);
      printUpgradeNotes(io, notes, from, to);
    }
    return 0;
  }
}
