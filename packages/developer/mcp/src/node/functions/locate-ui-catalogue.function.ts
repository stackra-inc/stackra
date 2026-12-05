/**
 * Stackra file contract:
 * Purpose: `locateUiCatalogue(root)`, the folder of the component catalogue @stackra/ui ships
 *          (`assets/data/catalogue`, STA-3297): the copy the repository resolves `@stackra/ui` to, else the one in the
 *          root `node_modules`, else the package's own folder in the Stackra repository, else the first app or package
 *          that installed it.
 * Boundary: reads the file system only (existence checks and module resolution); never the network, so `ui_search`
 *           and `ui_describe` work offline.
 * Runtime: node
 * Governing contract: STA-3297 (ask 4); ADR 0521 decision 11.
 */
import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

/** Where the catalogue sits inside the package. */
const CATALOGUE = join("assets", "data", "catalogue");

/**
 * The @stackra/ui package folder `require` resolves from `root`, or undefined.
 *
 * @param root - the folder to resolve from.
 * @returns the package folder.
 */
const resolved = (root: string): string | undefined => {
  try {
    return dirname(createRequire(join(root, "package.json")).resolve("@stackra/ui/package.json"));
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
  // pnpm installs a package only where it is declared, so an app's own node_modules is searched last
  const members = ["apps", "packages"].flatMap((group) => {
    const folder = join(root, group);
    return existsSync(folder)
      ? readdirSync(folder, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => join(folder, entry.name, "node_modules", "@stackra", "ui"))
      : [];
  });
  const candidates = [
    resolved(root),
    join(root, "node_modules", "@stackra", "ui"),
    join(root, "packages", "design-system", "ui"),
    ...members,
  ];
  for (const candidate of candidates) {
    if (candidate && existsSync(join(candidate, CATALOGUE, "index.json")))
      return join(candidate, CATALOGUE);
  }
  return undefined;
}
