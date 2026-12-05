/**
 * Stackra file contract:
 * Purpose: `AssetsSyncCommand`, `stackra assets sync`: renders every app asset slot of the declared families from
 *          `assets/brand/brand.yaml` into `.stackra/brand/app/` with its asset manifest, writes the committed README
 *          banners and social preview into `.github/assets/app/` (decision D3, `repository` family only) and the
 *          generated slot block of `assets/brand/README.md`; each file only when it changed. `stackra gen` runs the same
 *          step at a workspace root that has `brand.yaml`. Exits 1 when `brand.yaml` is missing or invalid, or a
 *          declared family's source is missing.
 * Boundary: writes only what `runAssetKit` writes. Rendering is resvg (WebAssembly; decision D9).
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D3, D7 and D9); ADR 0506.
 */
import { Command, type CommandIo } from "@stackra/console";

import { runAssetKit } from "@stackra/brand-kit";

import { reportFindings } from "#node/functions/report-findings.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";

/** Renders the asset slots. */
export class AssetsSyncCommand extends Command({
  name: "assets:sync",
  description: "Render every app asset slot from assets/brand/brand.yaml into .stackra/brand/app/",
  bin: true,
}) {
  /** Renders; resolves with the exit code. */
  async handle(io: CommandIo): Promise<number> {
    const result = await runAssetKit({ root: workspaceRoot(io.cwd) });
    if (!io.json) for (const file of result.changed) io.output.info(`wrote ${file}`);
    return reportFindings(
      io,
      result.issues.map(({ path, message }) => ({ dir: path, text: message })),
      result.changed.length > 0
        ? `wrote ${result.changed.length} file(s); ${result.manifest?.files.length ?? 0} slot file(s) current`
        : `${result.manifest?.files.length ?? 0} slot file(s) up to date`,
    );
  }
}
