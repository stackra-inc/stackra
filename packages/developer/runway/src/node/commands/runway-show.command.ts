/**
 * Stackra file contract:
 * Purpose: `RunwayShowCommand`, `runway show [--resolved] [--member <name>] [--diff]` (plan item A42,
 *          recommendation 3; A55 option 4): prints the root `runway.yaml`, or one member's, as YAML with every value
 *          followed by its source (`# built-in`, `# preset`, `# root`, `# member`). With `--resolved` it is the
 *          effective configuration: for the root, Runway's built-in defaults (`RUNWAY_DEFAULTS`: every environment
 *          when the file names none), the hosting preset (`hosting:`, `compose` when absent) and the file; for a
 *          member, the root's defaults for its kind and its services destination under the member's own file. With
 *          `--diff` (root only) it lists instead the keys the file writes with the default value and the must-have
 *          and recommended keys still without one (the owner's direction of 2026-12-04). With `--json` the same
 *          values are rows of `{ path, value, source }`. A root that still holds the engine block removed in
 *          0.34.0 is refused (`runway_engine_block_removed`), so it is never printed.
 * Boundary: read-only: reads the runway files under the repository root and checks them, writes nothing, reaches no
 *           network and reads no secret store. Runway files hold secret NAMES only, so no secret value is printed.
 *           The work is `runwayView`'s and `renderResolvedRunway`'s; this class parses options and prints.
 * Runtime: node
 * Governing contract: ADR 0296; ADR 0173 (names only); ADR 0506 (decision 8); plan A42, A55.
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { RunwayKeyLevel } from "#core/enums/runway-key-level.enum";
import { renderResolvedRunway } from "#core/functions/render-resolved-runway.function";
import type { DefaultsDiff } from "#core/types/defaults-diff.type";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { runwayView } from "#node/functions/runway-view.function";
import type { RunwayView } from "#node/types/runway-view.type";

/** Prints a runway file, as written or resolved, every value with its source. */
export class RunwayShowCommand extends Command({
  name: "show",
  bin: true,
  description:
    "Print a runway file with each value's source; --resolved applies the built-in defaults and the hosting preset",
  examples: [
    "runway show --resolved",
    "runway show --resolved --member example",
    "runway show --resolved --member services/example --json",
    "runway show --resolved --diff",
  ],
}) {
  /** Apply Runway's layers. */
  @Option({
    description:
      "Show the effective configuration: built-in defaults, the hosting preset, then the file",
  })
  resolved = false;

  /** One member instead of the root. */
  @Option({
    description:
      "A member to show instead of the root: its folder (services/example) or a name under apps, services or workers",
  })
  @Str
  member?: string;

  /** Compare the root file with Runway's defaults instead of printing it. */
  @Option({
    description:
      "List the keys the root file writes with Runway's default value and the must-have and recommended keys left without one",
  })
  diff = false;

  /**
   * Builds the view: with `--json` returns it (the envelope's data); otherwise prints it as YAML (or the comparison
   * with `--diff`) and returns nothing, so the console does not print the data a second time.
   */
  handle(io: CommandIo): RunwayView | undefined {
    const view = runwayView(repositoryRoot(io.cwd), {
      resolved: this.resolved,
      diff: this.diff,
      ...(this.member === undefined ? {} : { member: this.member }),
    });
    if (io.json) return view;
    if (view.diff !== undefined) {
      io.stdout.write(`${diffLines(view.file, view.diff).join("\n")}\n`);
      return undefined;
    }
    const header = this.resolved
      ? [
          `# ${view.file}, resolved: Runway's built-in defaults, then the hosting preset, then the file.`,
          `# Hosting preset: ${view.hosting?.preset} (${view.hosting?.source}).`,
        ]
      : [`# ${view.file}, as written.`];
    // Raw, with no console gutter, so the YAML can be copied into a runway file as it is.
    io.stdout.write(
      `${[
        ...header,
        "# Each value ends with its source: built-in, preset, root or member. Names only, never a secret value.",
        renderResolvedRunway(view).trimEnd(),
      ].join("\n")}\n`,
    );
    return undefined;
  }
}

/** `rows`, or one "(none)" line when there are none. */
function listed(rows: readonly string[]): readonly string[] {
  return rows.length === 0 ? ["  (none)"] : rows;
}

/** The `--diff` text: the keys equal to the default, then the must-have and recommended keys without a value. */
function diffLines(file: string, diff: DefaultsDiff): string[] {
  const must = diff.missing.filter(({ level }) => level === RunwayKeyLevel.Must);
  const recommended = diff.missing.filter(({ level }) => level === RunwayKeyLevel.Recommended);
  return [
    `# ${file} compared with Runway's defaults.`,
    "Written with the default value (kept on purpose, or removable):",
    ...listed(diff.equal.map(({ path, value }) => `  ${path.join(".")}: ${JSON.stringify(value)}`)),
    "Must have, no value yet:",
    ...listed(must.map(({ path }) => `  ${path.join(".")}`)),
    "Recommended, no value yet:",
    ...listed(recommended.map(({ path }) => `  ${path.join(".")}`)),
  ];
}
