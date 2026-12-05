/**
 * Stackra file contract:
 * Purpose: `readBrandSources(root)`, everything an app run reads from disk: `assets/brand/brand.yaml` (its bytes and
 *          its parse) and the bytes of every file it names (each override folder, the Icon Composer `.icon`, read
 *          file by file), keyed `assets/brand/`-relative.
 * Boundary: reads only; never writes. A named file that does not exist is simply not in `files` (the report marks
 *           it missing). Paths come from the checked declaration, which refuses `..` segments.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D1).
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import type { BrandDeclaration } from "#contracts/types/brand-declaration.type";
import type { SourceRole } from "#contracts/types/source-role.type";
import { ASSET_DEFAULTS } from "#core/constants/asset-defaults.constant";
import { SOURCE_ROLES } from "#core/constants/source-roles.constant";
import { declaredFile } from "#core/functions/declared-file.function";
import { listFiles } from "#core/functions/list-files.function";
import type { BrandSources } from "#core/types/brand-sources.type";

/**
 * The declaration bytes and the files `declaration` names.
 *
 * @example
 * const { bytes, files } = await readBrandSources("/repo", declaration);
 */
export async function readBrandSources(
  root: string,
  declaration?: BrandDeclaration,
): Promise<BrandSources> {
  const file = join(root, ASSET_DEFAULTS.brandFile);
  const bytes = existsSync(file) ? new Uint8Array(readFileSync(file)) : undefined;
  const files = new Map<string, Uint8Array>();
  if (declaration === undefined) return bytes === undefined ? { files } : { bytes, files };
  const dir = join(root, ASSET_DEFAULTS.brandDir);
  for (const role of Object.keys(SOURCE_ROLES) as SourceRole[]) {
    const path = declaredFile(declaration, role);
    if (path === undefined || files.has(path) || !existsSync(join(dir, path))) continue;
    if (statSync(join(dir, path)).isDirectory()) {
      // An Icon Composer `.icon` is a folder: every file in it, copied as it is.
      for (const inner of await listFiles(join(dir, path)))
        files.set(`${path}/${inner}`, new Uint8Array(readFileSync(join(dir, path, inner))));
    } else files.set(path, new Uint8Array(readFileSync(join(dir, path))));
  }
  return bytes === undefined ? { files } : { bytes, files };
}
