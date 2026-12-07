/**
 * Stackra file contract:
 * Purpose: `addCatalogEntries(source, dependencies, cliVersion)`, a workspace's `pnpm-workspace.yaml` text with every
 *          `catalog:` entry the given dependencies name and no catalog of the workspace holds added: a `default` entry
 *          (`catalog:`) and a `build` or `quality` one at the version `SERVICE_CATALOGS` ships (or a caller's own
 *          table of versions, read first), a `stackra` one at the running CLI's version. With `catalogMode: strict` pnpm refuses an install that names an entry the catalog
 *          lacks (`ERR_PNPM_CATALOG_ENTRY_NOT_FOUND_FOR_SPEC`), and the failed install had already removed the
 *          app's `node_modules` (R2 of the 0.34.0 CLI test matrix, STA-3472).
 * Boundary: pure; returns text and writes nothing. Comments, order and the existing entries are kept (a `yaml`
 *           document edit, never a rewrite): each new entry goes in at its sorted place in the catalog that pnpm
 *           reads for it (the top-level `catalog` when the file has one, else `catalogs.default`), sorted in
 *           code-point order (`codePointOrder`) as pnpm sorts (STA-2869). An entry already in any spelling of its
 *           catalog is left alone, whatever its version. An entry with no known version is returned in `unknown`,
 *           for the caller to name.
 * Runtime: node
 * Governing contract: ADR 0500 (decision 4: `stackra new` is the one scaffolder); versions policy (catalogs, exact
 *                     pins); STA-2869; STA-3462; STA-3472.
 */
import { isMap, isScalar, parseDocument, type Document } from "yaml";

import { SERVICE_CATALOGS } from "#node/constants/service-catalogs.constant";
import { codePointOrder } from "#node/functions/code-point-order.function";
import type { CatalogEntriesResult } from "#node/types/catalog-entries-result.type";

/** The path of the map pnpm reads `catalog` from in `document`. */
function catalogPath(document: Document, catalog: string): string[] {
  if (catalog !== "default") return ["catalogs", catalog];
  // pnpm reads the default catalog from either spelling, never both: keep to the one the file already uses.
  if (document.has("catalog")) return ["catalog"];
  return document.has("catalogs") ? ["catalogs", "default"] : ["catalog"];
}

/** Whether `document` already holds `name` in `catalog`, in either spelling of the default one. */
function holds(document: Document, catalog: string, name: string): boolean {
  if (catalog === "default")
    return document.hasIn(["catalog", name]) || document.hasIn(["catalogs", "default", name]);
  return document.hasIn(["catalogs", catalog, name]);
}

/** A map key as text: the value of a scalar node, else the key itself. */
function keyOf(key: unknown): string {
  return String(isScalar(key) ? key.value : key);
}

/** Puts `name: version` into the map at `path`, at its sorted place, creating the map when it is missing. */
function insertSorted(document: Document, path: string[], name: string, version: string): void {
  const map = document.getIn(path, true);
  if (!isMap(map)) {
    document.setIn(path, document.createNode({ [name]: version }));
    return;
  }
  // Code-point order, the order pnpm writes catalogs in; `localeCompare` would misplace an upper-case or `@` name.
  const at = map.items.findIndex((pair) => codePointOrder(keyOf(pair.key), name) > 0);
  map.items.splice(at === -1 ? map.items.length : at, 0, document.createPair(name, version));
}

/**
 * The workspace text with the missing catalog entries of `dependencies` added.
 *
 * @param source - the workspace's `pnpm-workspace.yaml` text.
 * @param dependencies - dependency name to specifier; only `catalog:` and `catalog:<name>` specifiers count.
 * @param cliVersion - the running CLI's version, for a missing `catalog:stackra` entry.
 * @param versions - more known versions by catalog, read before `SERVICE_CATALOGS` (`stackra create --target workers`
 *   passes `WORKERS_DEV_CATALOGS`, the local Workers runtime and the Postgres socket server its services need).
 * @example
 * addCatalogEntries("catalogs:\n  default:\n    zod: 4.6.7\n", { "@mikro-orm/pglite": "catalog:" }, "0.34.1").added;
 * // ["@mikro-orm/pglite@7.2.5 (catalog default)"]
 */
export function addCatalogEntries(
  source: string,
  dependencies: Readonly<Record<string, string>>,
  cliVersion: string,
  versions: Readonly<Record<string, Readonly<Record<string, string>>>> = {},
): CatalogEntriesResult {
  const document = parseDocument(source);
  const added: string[] = [];
  const unknown: string[] = [];
  for (const [name, specifier] of Object.entries(dependencies)) {
    if (!specifier.startsWith("catalog:")) continue;
    const catalog = specifier.slice("catalog:".length) || "default";
    if (holds(document, catalog, name)) continue;
    const version =
      catalog === "stackra"
        ? cliVersion
        : (versions[catalog]?.[name] ?? SERVICE_CATALOGS[catalog]?.[name]);
    if (version === undefined) {
      unknown.push(`${name} (${specifier})`);
      continue;
    }
    insertSorted(document, catalogPath(document, catalog), name, version);
    added.push(`${name}@${version} (catalog ${catalog})`);
  }
  // No line folding: a long comment or value stays on its one line, as the author wrote it.
  return {
    content: added.length > 0 ? document.toString({ lineWidth: 0 }) : source,
    added,
    unknown,
  };
}
