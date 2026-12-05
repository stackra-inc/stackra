/**
 * Stackra file contract:
 * Purpose: `readCatalogueInput`, the files the catalogue check reads: the registry entry files, the component folders
 *          of @stackra/ui that hold a props file, the value exports and folders of each of its entry barrels (from its
 *          package.json `exports`), and the API docs the shipped catalogue holds.
 * Boundary: reads files only (the entry files are imported; they hold data and type-only imports); `checkCatalogue`
 *           judges what this returns.
 * Runtime: node
 * Governing contract: STA-3297 (the catalogue check CI runs).
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import type { ApiDoc } from "../src/types/api-doc.type.ts";
import type { ComponentEntry } from "../src/types/component-entry.type.ts";
import type { CatalogueBarrel } from "./catalogue-barrel.type.ts";
import type { CatalogueCheckInput } from "./catalogue-check-input.type.ts";
import { CATALOGUE_DIR } from "./catalogue-dir.constant.ts";
import { listPropsFiles } from "./list-props-files.function.ts";

/** The subpaths that are not component barrels: core, contracts, the form engine, the module and the test fakes. */
const NOT_COMPONENTS = new Set([".", "./contracts", "./form", "./node", "./testing", "./assets/*"]);

/** A value or type re-export: `export { A, B as C, type D } from "…";` (types are dropped by the caller). */
const RE_EXPORT = /export\s+(type\s+)?\{([^}]*)\}\s*from\s*"([^"]+)"/g;

/**
 * The value names and folders one barrel file re-exports.
 *
 * @param file - the barrel's source file.
 * @returns its value export names and the component folders they come from.
 */
function readBarrel(file: string): CatalogueBarrel {
  const names = new Set<string>();
  const folders = new Set<string>();
  const source = readFileSync(file, "utf8");
  for (const [, isType, list = "", from = ""] of source.matchAll(RE_EXPORT)) {
    if (isType) continue;
    let hasValue = false;
    for (const raw of list.split(",")) {
      const item = raw.trim();
      if (item === "" || item.startsWith("type ")) continue;
      // `A as B` exports B
      names.add(item.split(/\s+as\s+/).at(-1) ?? item);
      hasValue = true;
    }
    // `#react/<folder>/…` or `#native/<folder>/…`
    const folder = /^#(?:react|native)\/([^/]+)\//.exec(from)?.[1];
    if (hasValue && folder) folders.add(folder);
  }
  return { names, folders };
}

/**
 * Every registry entry under `registry` (`src/registry/components/free` by default), imported one file at a time.
 *
 * @param registry - the folder of entry files.
 * @returns the entries, by file name.
 */
async function readEntries(registry: string): Promise<ComponentEntry[]> {
  const entries: ComponentEntry[] = [];
  for (const file of readdirSync(registry)
    .filter((name) => name.endsWith(".ts"))
    .toSorted()) {
    const module = (await import(pathToFileURL(join(registry, file)).href)) as Record<
      string,
      ComponentEntry
    >;
    const entry = Object.values(module)[0];
    if (!entry) throw new Error(`${file}: exports no entry`);
    entries.push(entry);
  }
  return entries;
}

/**
 * Reads the catalogue check's input from the repository.
 *
 * @param root - the repository root.
 * @param registry - the folder of registry entry files; the showcase's own by default. The check's failure proof
 *   points it at a throwaway copy with one entry removed.
 * @returns what `checkCatalogue` needs.
 */
export async function readCatalogueInput(
  root: string,
  registry = join(root, "packages/design-system/showcase/src/registry/components/free"),
): Promise<CatalogueCheckInput> {
  const ds = join(root, "packages/design-system");
  const ui = join(ds, "ui");
  const files = listPropsFiles(ds);
  const folders = {
    react: [...new Set(files.filter((f) => f.platform === "react").map((f) => f.slug))],
    native: [...new Set(files.filter((f) => f.platform === "native").map((f) => f.slug))],
  };

  // every component subpath of package.json `exports`, by its source file (`@stackra/source`)
  const manifest = JSON.parse(readFileSync(join(ui, "package.json"), "utf8")) as {
    readonly exports: Record<string, string | Record<string, string>>;
  };
  const barrels: Record<string, CatalogueBarrel> = {};
  for (const [subpath, target] of Object.entries(manifest.exports)) {
    if (NOT_COMPONENTS.has(subpath) || typeof target === "string") continue;
    const source = target["@stackra/source"];
    if (!source) continue;
    const file = join(ui, source);
    if (existsSync(file)) barrels[subpath.replace(/^\.\//, "")] = readBarrel(file);
  }

  // the docs the shipped catalogue holds, one file per entry with each platform's API
  const docs: ApiDoc[] = [];
  const components = join(ui, CATALOGUE_DIR, "components");
  if (existsSync(components) && statSync(components).isDirectory()) {
    for (const file of readdirSync(components).filter((name) => name.endsWith(".json"))) {
      const record = JSON.parse(readFileSync(join(components, file), "utf8")) as {
        readonly api: Partial<Record<"react" | "native", ApiDoc>>;
      };
      docs.push(...Object.values(record.api));
    }
  }

  return { entries: await readEntries(registry), folders, barrels, docs };
}
