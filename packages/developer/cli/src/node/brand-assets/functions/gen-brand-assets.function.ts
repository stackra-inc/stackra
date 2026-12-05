/**
 * Stackra file contract:
 * Purpose: `genBrandAssets(root, check, io)`, the app asset kit step of `stackra gen` at a workspace root: when
 *          `assets/brand/brand.yaml` exists, `gen` renders the slots (`stackra assets sync`) and keeps the committed
 *          repository images and the README slot block current; `gen --check` writes nothing and fails when any of
 *          them is stale (the drift check). Prints `gen: wrote <file>` per changed file and one line per issue, as
 *          gen's other workspace steps do; resolves true when clean.
 * Boundary: a root without `brand.yaml` (core itself, an app made before 0.34.0) is skipped silently. Placeholders are
 *           never a gen failure (decision D6: they warn until a production release).
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D3 and D7); ADR 0294 (decision 22: gen
 *                     --check is the CI gate).
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import { ASSET_DEFAULTS, runAssetKit } from "@stackra/brand-kit";

import type { CliIo } from "#node/types/cli-io.type";

/**
 * Runs the asset step; resolves true when nothing is wrong.
 *
 * @example
 * const clean = await genBrandAssets(cwd, options.check === true, io);
 */
export async function genBrandAssets(
  root: string,
  check: boolean,
  io: Pick<CliIo, "out" | "err">,
): Promise<boolean> {
  if (!existsSync(join(root, ASSET_DEFAULTS.brandFile))) return true;
  const result = await runAssetKit({ root, check });
  if (!check) for (const file of result.changed) io.out(`gen: wrote ${file}\n`);
  for (const issue of result.issues) io.err(`gen: ${issue.path}: ${issue.message}\n`);
  return result.ok;
}
