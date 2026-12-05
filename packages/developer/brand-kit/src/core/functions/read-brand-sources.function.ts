/**
 * Stackra file contract:
 * Purpose: `readBrandSources(root)`, everything an app run reads from disk: `assets/brand/brand.yaml` (its bytes and
 *          its parse) and the bytes of every file it names (each override folder, the Icon Composer `.icon`, read
 *          file by file), keyed `assets/brand/`-relative.
 * Boundary: reads only; never writes. A named file that does not exist is simply not in `files` (the report marks
 *           it missing). Paths come from the checked declaration, which refuses `..` segments; a committed symlink
 *           could still point anywhere, so a source that is a symlink, or whose real path leaves `assets/brand/`, is
 *           not read and is named in `problems` instead (inside an `.icon` folder, symlinks are skipped by
 *           `listFiles`, which keeps regular files only). Known limit: the checks run before the reads they guard, so
 *           a concurrent local writer could swap a path in between; a CI checkout has no such writer.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D1).
 */
import { existsSync, lstatSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, sep } from "node:path";

import type { BrandDeclaration } from "#contracts/types/brand-declaration.type";
import type { SourceRole } from "#contracts/types/source-role.type";
import { ASSET_DEFAULTS } from "#core/constants/asset-defaults.constant";
import { SOURCE_ROLES } from "#core/constants/source-roles.constant";
import { declaredFile } from "#core/functions/declared-file.function";
import { listFiles } from "#core/functions/list-files.function";
import type { BrandSources } from "#core/types/brand-sources.type";

/** True when `path` is `base` or below it. */
const inside = (base: string, path: string) => path === base || path.startsWith(`${base}${sep}`);

/**
 * The declaration bytes and the files `declaration` names.
 *
 * @example
 * const { bytes, files, problems } = await readBrandSources("/repo", declaration);
 */
export async function readBrandSources(
  root: string,
  declaration?: BrandDeclaration,
): Promise<BrandSources> {
  const file = join(root, ASSET_DEFAULTS.brandFile);
  const bytes = existsSync(file) ? new Uint8Array(readFileSync(file)) : undefined;
  const files = new Map<string, Uint8Array>();
  const problems: string[] = [];
  const done = (): BrandSources =>
    bytes === undefined ? { files, problems } : { bytes, files, problems };
  if (declaration === undefined) return done();
  const dir = join(root, ASSET_DEFAULTS.brandDir);
  // The real folder, so a symlinked source is judged against where assets/brand/ really is.
  const real = realpathSync(dir);
  if (!inside(realpathSync(root), real)) {
    problems.push(
      `${ASSET_DEFAULTS.brandDir}: is a link out of the repository; sources are not read`,
    );
    return done();
  }
  for (const role of Object.keys(SOURCE_ROLES) as SourceRole[]) {
    const path = declaredFile(declaration, role);
    if (path === undefined || files.has(path) || !existsSync(join(dir, path))) continue;
    const where = `${ASSET_DEFAULTS.brandDir}/${path}`;
    if (
      lstatSync(join(dir, path)).isSymbolicLink() ||
      !inside(real, realpathSync(join(dir, path)))
    ) {
      if (!problems.some((line) => line.startsWith(`${where}:`)))
        problems.push(
          `${where}: is a symlink or leaves ${ASSET_DEFAULTS.brandDir}/; commit the file itself`,
        );
      continue;
    }
    if (statSync(join(dir, path)).isDirectory()) {
      // An Icon Composer `.icon` is a folder: every regular file in it, copied as it is.
      for (const inner of await listFiles(join(dir, path)))
        files.set(`${path}/${inner}`, new Uint8Array(readFileSync(join(dir, path, inner))));
    } else files.set(path, new Uint8Array(readFileSync(join(dir, path))));
  }
  return done();
}
