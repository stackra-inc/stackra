/**
 * Stackra file contract:
 * Purpose: `locateUiCatalogue(root)`, the folder of the component catalogue @stackra/ui ships
 *          (`assets/data/catalogue`, STA-3297). It resolves `@stackra/ui/assets/data/catalogue/index.json` through
 *          the package's own `exports` (`./assets/*`; `./package.json` is not exported, review M1), first from the
 *          root, then from every member that may have installed it (one or two folders down under `apps`, `packages`,
 *          `services` and `workers`), then the package's own folder in the Stackra repository.
 * Boundary: reads the file system only (module resolution, existence and real-path checks); never the network. A
 *           resolved index must really lie inside a package named `@stackra/ui` and inside the repository, its symbolic
 *           links followed; the folder returned is its real path.
 * Runtime: node
 * Governing contract: STA-3297 (ask 4); ADR 0521 decision 11.
 */
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, sep } from "node:path";

/** The catalogue index as a package subpath, which `./assets/*` exports. */
const INDEX = "@stackra/ui/assets/data/catalogue/index.json";

/** The member folders a repository may install @stackra/ui in, one or two levels down. */
const MEMBER_GROUPS = ["apps", "packages", "services", "workers"];

/**
 * The sub-folders of `folder` that are real folders (a symbolic link is skipped), or none.
 *
 * @param folder - the folder to list.
 * @returns their paths.
 */
const foldersOf = (folder: string): string[] =>
  lstatSync(folder, { throwIfNoEntry: false })?.isDirectory()
    ? readdirSync(folder, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && entry.name !== "node_modules")
        .map((entry) => join(folder, entry.name))
    : [];

/**
 * The catalogue folder `index` belongs to, when it really sits inside a package named `@stackra/ui`.
 *
 * @param index - a candidate `index.json`.
 * @param root - the repository root the index must lie inside.
 * @returns the catalogue folder's real path, or undefined.
 */
function checked(index: string, root: string): string | undefined {
  if (!existsSync(index)) return undefined;
  // assets/data/catalogue/index.json -> the package root, four levels up
  const pkg = dirname(dirname(dirname(dirname(index))));
  try {
    const manifest = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8")) as {
      name?: unknown;
    };
    if (manifest.name !== "@stackra/ui") return undefined;
    const realIndex = realpathSync(index);
    const realPkg = realpathSync(pkg);
    // inside the package, and inside the repository (a resolution through NODE_PATH or a parent folder's
    // node_modules is another project's copy)
    if (!realIndex.startsWith(realPkg + sep) || !realIndex.startsWith(realpathSync(root) + sep))
      return undefined;
    return dirname(realIndex);
  } catch {
    return undefined;
  }
}

/**
 * The index `require` resolves from `folder` through the package's `exports`, or undefined.
 *
 * @param folder - the folder to resolve from (its `package.json` need not exist).
 * @returns the resolved `index.json`.
 */
const resolvedFrom = (folder: string): string | undefined => {
  try {
    return createRequire(join(folder, "package.json")).resolve(INDEX);
  } catch {
    return undefined;
  }
};

/**
 * The catalogue folder for `root`, or undefined when no installed @stackra/ui ships one.
 *
 * @param root - the repository root.
 * @returns the folder that holds `index.json`.
 * @example
 * const dir = locateUiCatalogue(process.cwd()); // ".../node_modules/@stackra/ui/assets/data/catalogue"
 */
export function locateUiCatalogue(root: string): string | undefined {
  // pnpm installs a package only where it is declared, so every member is a place to resolve from
  const members = MEMBER_GROUPS.flatMap((group) => {
    const level1 = foldersOf(join(root, group));
    return [...level1, ...level1.flatMap(foldersOf)];
  });
  for (const folder of [root, ...members]) {
    const index = resolvedFrom(folder);
    const dir = index === undefined ? undefined : checked(index, root);
    if (dir) return dir;
  }
  // the Stackra repository itself: the package's own folder
  return checked(
    join(root, "packages", "design-system", "ui", "assets", "data", "catalogue", "index.json"),
    root,
  );
}
