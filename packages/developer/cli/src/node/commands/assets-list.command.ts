/**
 * Stackra file contract:
 * Purpose: `AssetsListCommand`, `stackra assets list [--all] [--json]`: the app asset slots of this repository as a
 *          checklist grouped by family, one row per slot of the families `assets/brand/brand.yaml` declares (`--all`: all 36): its size, the
 *          file it is made into (or read from), whether it is still the Stackra placeholder, and what happens if it
 *          is missing. Store art and screenshots are listed, never made (decision D8). `--json` gives agents the rows
 *          (`AssetSlotRow`), the source states and the problems. Problems with `brand.yaml` or a source print as
 *          warnings; a missing or invalid `brand.yaml` exits 1.
 * Boundary: read-only (`assetReport` of @stackra/brand-kit). Runs at the workspace root wherever it is started.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D6, D7, D8); ADR 0506 (console commands).
 */
import { Command, Option, type CommandIo } from "@stackra/console";

import { AssetFamily, SlotState } from "@stackra/brand-kit/contracts";
import { Enum } from "@stackra/contracts";
import { assetReport } from "@stackra/brand-kit";

import { workspaceRoot } from "#node/functions/workspace-root.function";

/** What the Placeholder column says per state. */
const SAYS: Readonly<Record<SlotState, string>> = {
  [SlotState.Placeholder]: "yes",
  [SlotState.Replaced]: "no",
  [SlotState.Missing]: "missing",
  [SlotState.NotMade]: "not made",
};

/** The checklist status of a slot state: placeholders and missing slots warn, never fail. */
const status = (state: SlotState) =>
  state === SlotState.Replaced
    ? ("ok" as const)
    : state === SlotState.NotMade
      ? ("info" as const)
      : ("warn" as const);

/** Every family, in catalogue order, for `--all`. */
const FAMILIES: readonly string[] = Enum.values(AssetFamily);

/** Lists the asset slots. */
export class AssetsListCommand extends Command({
  name: "assets:list",
  description:
    "List every app asset slot: size, file, still the Stackra placeholder, and what if missing",
  bin: true,
  tool: { readOnly: true },
  examples: ["stackra assets list", "stackra assets list --all --json"],
}) {
  /** Every family, not only the declared ones. */
  @Option({ description: "Show every slot family, not only the ones brand.yaml targets" })
  all = false;

  /** Prints the table; resolves with the exit code. */
  async handle(io: CommandIo): Promise<number> {
    const report = await assetReport(workspaceRoot(io.cwd), { all: this.all });
    if (io.json) {
      io.output.json({
        file: report.file,
        problems: report.problems,
        sources: report.sources,
        rows: report.rows,
      });
      return report.declaration === undefined ? 1 : 0;
    }
    for (const problem of report.problems) io.output.warn(problem);
    if (report.declaration === undefined) {
      io.output.error(
        "No valid assets/brand/brand.yaml: add one (see @stackra/brand-kit's README), then run stackra assets sync",
      );
      return 1;
    }
    // A checklist, not a table: every slot keeps its full file path and consequence (a table would cut the widest
    // column to fit the terminal). Placeholders and missing slots are warnings, never failures.
    io.output.checklist({
      rows: report.rows.map((row) => ({
        name: `${row.label} (${row.platform}, ${row.channel}, ${row.need})`,
        status: status(row.state),
        group: row.family,
        detail: `placeholder: ${SAYS[row.state]} · size: ${row.size} · file: ${row.file} · if missing: ${row.ifMissing}`,
      })),
      groups: this.all ? FAMILIES : [...report.declaration.targets],
    });
    const left = report.rows.filter((row) => row.state === SlotState.Placeholder).length;
    if (left > 0)
      io.output.warn(
        `${left} slot(s) still show the Stackra placeholder: replace the sources in assets/brand/ (never the files under .stackra/brand/), then run stackra assets sync`,
      );
    return 0;
  }
}
