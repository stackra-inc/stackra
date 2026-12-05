/**
 * Stackra file contract:
 * Purpose: `AssetsCheckCommand`, `stackra assets check [--production]`: writes nothing; validates
 *          `assets/brand/brand.yaml` and its sources, builds every slot twice (determinism) and compares the output
 *          folder, the committed repository images and the README slot block with a fresh build (drift). Slots still
 *          made from a Stackra placeholder are warnings; with `--production` (a production release or a store
 *          submission, decision D6) each is a failure naming the slot and the source to replace. Each finding is a
 *          checklist row (the `--json` data); a failure exits 1. `stackra validate` and `stackra gen --check` run the
 *          same check.
 * Boundary: read-only (`runAssetKit` in check mode, `releaseBlockers`).
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D6 and D7); ADR 0506.
 */
import { Command, Option, type CommandIo } from "@stackra/console";

import { releaseBlockers, runAssetKit } from "@stackra/brand-kit";

import { workspaceRoot } from "#node/functions/workspace-root.function";

/** Checks the asset slots. */
export class AssetsCheckCommand extends Command({
  name: "assets:check",
  description:
    "Check brand.yaml, determinism and drift of every app asset slot; --production refuses placeholders",
  bin: true,
  tool: { readOnly: true },
  examples: ["stackra assets check", "stackra assets check --production"],
}) {
  /** Fail on every slot still made from a Stackra placeholder, as a production release does. */
  @Option({
    description: "Fail on Stackra placeholders, as a production release or store submission does",
  })
  production = false;

  /** Runs the check; resolves with the exit code. */
  async handle(io: CommandIo): Promise<number> {
    const result = await runAssetKit({ root: workspaceRoot(io.cwd), check: true });
    const placeholder = this.production ? ("fail" as const) : ("warn" as const);
    const rows = [
      ...result.issues.map(({ path, message }) => ({
        name: path,
        status: "fail" as const,
        detail: message,
      })),
      ...releaseBlockers(result.report).map((row) => ({
        name: row.label,
        status: placeholder,
        detail: `still the Stackra placeholder (${row.source}); replace it before a production release`,
      })),
    ];
    if (rows.length === 0) {
      io.output.success(
        `${result.manifest?.files.length ?? 0} slot file(s) current, no placeholder left`,
      );
      return 0;
    }
    io.output.checklist({ rows });
    return rows.some((row) => row.status === "fail") ? 1 : 0;
  }
}
