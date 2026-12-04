/**
 * Stackra file contract:
 * Purpose: `kitAssetPath(rel)`, the absolute path of a file under this package's `assets/` folder (the agent guard,
 *          the required Claude Code settings). It walks up from this module to the folder whose package.json names
 *          `@stackra/agents`, so it finds the assets from the source tree (tests), from `dist/` (the built package)
 *          and from an app's `node_modules/@stackra/agents/` alike.
 * Boundary: reads package.json files on the way up; never reads the asset itself. Throws when no such package
 *           folder holds the asset, so a broken install is reported, never silently skipped.
 * Runtime: node
 * Governing contract: loop 1 step 6 (STA-3268: the guard ships as an asset of @stackra/agents).
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The package whose assets these are. */
const PACKAGE = "@stackra/agents";

/** Whether `dir` holds this package's package.json. */
const isPackageRoot = (dir: string): boolean => {
  const file = join(dir, "package.json");
  if (!existsSync(file)) return false;
  try {
    return (JSON.parse(readFileSync(file, "utf8")) as { name?: unknown }).name === PACKAGE;
  } catch {
    return false;
  }
};

/**
 * The absolute path of `assets/<rel>` in this package.
 *
 * @param rel - the path under `assets/`, with `/` separators (`hooks/guard.mjs`).
 * @returns the asset's absolute path.
 * @throws Error when the package folder or the asset cannot be found.
 * @example
 * kitAssetPath("hooks/guard.mjs"); // "/…/node_modules/@stackra/agents/assets/hooks/guard.mjs"
 */
export function kitAssetPath(rel: string): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (;;) {
    if (isPackageRoot(dir)) {
      const path = join(dir, "assets", ...rel.split("/"));
      if (existsSync(path)) return path;
      throw new Error(`${PACKAGE}: assets/${rel} is missing from ${dir}; reinstall the package`);
    }
    const up = dirname(dir);
    if (up === dir)
      throw new Error(`${PACKAGE}: cannot find the package folder to read assets/${rel}`);
    dir = up;
  }
}
