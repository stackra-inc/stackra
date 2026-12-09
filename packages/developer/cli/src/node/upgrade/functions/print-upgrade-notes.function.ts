/**
 * Stackra file contract:
 * Purpose: `printUpgradeNotes(io, notes, from, to)`, the upgrade notes on the terminal: each line's title (pending ones
 *          marked), its public page and its text, oldest line first; a line this CLI holds no copy of names its page and
 *          the newer CLI that prints it; no note at all says that the move asks nothing of the app.
 * Boundary: prints only; the `--json` data is the caller's.
 * Runtime: node
 * Governing contract: ADR 0013 (decision 5); ADR 0199 (decision 2); STA-145.
 */
import type { CommandIo } from "@stackra/console";

import type { UpgradeNote } from "#node/upgrade/types/upgrade-note.type";

/**
 * Prints the notes.
 *
 * @param io - the command's input and output.
 * @param notes - from `readUpgradeNotes`.
 * @param from - the version the app is on.
 * @param to - the version it moves to.
 * @example
 * printUpgradeNotes(io, readUpgradeNotes(upgradeNotesFolders(root), "0.36.1", "0.37.0"), "0.36.1", "0.37.0");
 */
export function printUpgradeNotes(
  io: CommandIo,
  notes: readonly UpgradeNote[],
  from: string,
  to: string,
): void {
  if (notes.length === 0) {
    io.output.info(
      `no release after ${from} up to ${to} has an upgrade note: it asks nothing of the app`,
    );
    return;
  }
  for (const note of notes) {
    io.output.title(`${note.title}${note.pending ? " (pending)" : ""}`);
    io.output.line(note.url);
    if (note.text === undefined) {
      io.output.warn(
        `this CLI holds no copy of the ${note.version} note: read it at ${note.url}, or print it with pnpm dlx @stackra/cli@${to} upgrade-notes --from ${from} --to ${to}`,
      );
      continue;
    }
    io.output.line();
    for (const line of note.text.split("\n")) io.output.line(line);
  }
}
