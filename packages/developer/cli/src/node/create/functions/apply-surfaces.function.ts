/**
 * Stackra file contract:
 * Purpose: `applySurfaces(files, chosen, app)`, what `stackra create --surfaces` (or its question) changes so the new
 *          app's files match the surfaces chosen: in the root `runway.yaml`, each chosen surface of `CREATE_SURFACES`
 *          the starter did not declare is added with its default entry (a mobile app also gets its identity from the
 *          app's name and key: the display name, the iOS bundle id and Android package `com.<key>.app`, the URL
 *          scheme `<key>`), and each one of them the starter declared but was not chosen is removed, with a block
 *          left empty removed too; in the root `package.json`, the Stackra line package a chosen web surface is
 *          served from (`@stackra/stackra-console`) becomes a dev dependency from `catalog:stackra` (and that catalog
 *          gains it at the CLI's version when it lacks it), and a line package no remaining `stackra/*` surface
 *          needs is dropped.
 * Boundary: pure: edits the YAML documents in memory, keeping their comments, and returns new files. Touches only the
 *           entries `CREATE_SURFACES` names (`surfaces.console`, `surfaces.admin`, `mobile.app`); every other surface,
 *           app or key of the runway stays as the starter wrote it, and an entry the starter already declares is kept
 *           as it is (its own line, packages and hosts), never overwritten with the default. The mobile assets
 *           (`assets/mobile/app`, `assets/store/app`) come from the starter through `starterFiles`'s `include`, not
 *           from here. A starter with no root `runway.yaml` is returned as it is.
 * Runtime: node
 * Governing contract: ADR 0441 (decision 3: root runway `surfaces` and `mobile`); ADR 0515 (decision 2: the console
 *                     on `stackra/console@0`); ADR 0436 (amendment of 2026-12-04: `stackra dev` serves the installed
 *                     line); ADR 0439; STA-3662.
 */
import { STACKRA_LINE_OWNER } from "@stackra/runway";
import { isMap, isScalar, parseDocument, type Document, type YAMLMap } from "yaml";

import { CREATE_SURFACES } from "#node/create/constants/create-surfaces.constant";
import { sorted } from "#node/functions/sorted.function";

/** The app's names a new entry is written with. */
type SurfaceApp = {
  /** The app's package name, kebab-case (`acme-shop`). */
  readonly name: string;

  /** The product key: the name without the characters outside [a-z0-9] (`acmeshop`). */
  readonly key: string;

  /** The exact `@stackra/*` version catalog `stackra` holds: the running CLI's. */
  readonly stackraVersion: string;
};

const decoder = new TextDecoder();
const encoder = new TextEncoder();

/** The display name of a kebab-case package name (`acme-shop` → `Acme Shop`). */
const titleOf = (name: string): string =>
  name
    .split("-")
    .filter((word) => word !== "")
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(" ");

/** The key as an id segment: a bundle id, a package id and a URL scheme each start with a letter. */
const idSegment = (key: string): string => (/^[a-z]/.test(key) ? key : `app${key}`);

/** The mobile identity a new app gets from its name and key; the developer sets the real ids before a release. */
function mobileIdentity(app: SurfaceApp): Record<string, unknown> {
  const id = `com.${idSegment(app.key)}.app`;
  return {
    name: { en: titleOf(app.name) },
    ios: { bundleId: id },
    android: { package: id },
    scheme: idSegment(app.key),
  };
}

/** The YAML document of `path` in `files`, or undefined when the file is missing. */
function documentOf(files: ReadonlyMap<string, Uint8Array>, path: string): Document | undefined {
  const bytes = files.get(path);
  if (bytes === undefined) return undefined;
  const document = parseDocument(decoder.decode(bytes));
  if (document.errors.length > 0)
    throw new Error(`${path} does not parse: ${document.errors[0]?.message ?? "unknown error"}`);
  return document;
}

/** The `@stackra/<owner>-<name>` packages of the `stackra/*` lines the runway's web surfaces still name. */
function linePackagesNamed(runway: Document): Set<string> {
  const needed = new Set<string>();
  const surfaces = runway.get("surfaces");
  if (!isMap(surfaces)) return needed;
  for (const pair of surfaces.items) {
    const key = isScalar(pair.key) ? String(pair.key.value) : String(pair.key);
    const shell: unknown = runway.getIn(["surfaces", key, "shell"]);
    const line =
      typeof shell === "string" ? /^([a-z][a-z0-9-]*)\/([a-z][a-z0-9-]*)@/.exec(shell) : null;
    if (line?.[1] === STACKRA_LINE_OWNER.owner)
      needed.add(`${STACKRA_LINE_OWNER.scope}/${line[1]}-${line[2] ?? ""}`);
  }
  return needed;
}

/** The root `package.json` with each needed line package as a dev dependency and every unneeded one dropped. */
function withLinePackages(
  manifest: Record<string, unknown>,
  needed: ReadonlySet<string>,
  offered: ReadonlySet<string>,
  spec: string,
): Record<string, unknown> {
  const current = manifest["devDependencies"];
  // A manifest with no dev dependencies and nothing to add stays as it is (no empty block).
  if ((typeof current !== "object" || current === null) && needed.size === 0) return manifest;
  const dev: Record<string, unknown> =
    typeof current === "object" && current !== null
      ? { ...(current as Record<string, unknown>) }
      : {};
  for (const name of offered) if (!needed.has(name)) Reflect.deleteProperty(dev, name);
  for (const name of needed) dev[name] ??= spec;
  // Code-point order, as pnpm and the scaffold write dependencies.
  const ordered = Object.fromEntries(
    sorted(Object.entries(dev), ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
  return { ...manifest, devDependencies: ordered };
}

/** Adds `name: version` to the YAML map `catalog` in code-point order, as the catalogs are kept. */
function addToCatalog(workspace: Document, catalog: YAMLMap, name: string, version: string): void {
  const pair = workspace.createPair(name, version);
  const at = catalog.items.findIndex(
    (item) => String(isScalar(item.key) ? item.key.value : item.key) > name,
  );
  if (at === -1) catalog.items.push(pair);
  else catalog.items.splice(at, 0, pair);
}

/**
 * `files` with the root runway, the root `package.json` and the workspace catalog matching `chosen`.
 *
 * @param files - the app's files after `starterFiles` (and the metadata answers).
 * @param chosen - the surface names to turn on (`parseSurfaces`' result, or the question's answer).
 * @param app - the app's name, product key and the CLI's `@stackra/*` version.
 * @returns new files; the input is not changed.
 * @throws Error when the root `runway.yaml`, `pnpm-workspace.yaml` or `package.json` does not parse.
 * @example
 * applySurfaces(files, ["console", "mobile"], { name: "acme-shop", key: "acmeshop", stackraVersion: "0.35.0" });
 * // runway.yaml: surfaces.console.shell stackra/console@0, mobile.app.template stackra/mobile@0
 */
export function applySurfaces(
  files: ReadonlyMap<string, Uint8Array>,
  chosen: readonly string[],
  app: SurfaceApp,
): Map<string, Uint8Array> {
  const out = new Map(files);
  const runway = documentOf(files, "runway.yaml");
  if (runway === undefined) return out;

  for (const surface of CREATE_SURFACES) {
    const at = [surface.block, surface.key];
    const declared = runway.hasIn(at) && runway.getIn(at) !== null;
    if (chosen.includes(surface.name) && !declared) {
      const entry =
        surface.block === "mobile"
          ? { ...surface.entry, identity: mobileIdentity(app) }
          : { ...surface.entry };
      runway.setIn(at, runway.createNode(entry));
    } else if (!chosen.includes(surface.name) && declared) runway.deleteIn(at);
  }
  // A block with nothing left in it says nothing: it goes, so the file holds only what the app has.
  for (const block of ["surfaces", "mobile"]) {
    const node = runway.get(block);
    if (isMap(node) && node.items.length === 0) runway.delete(block);
  }
  out.set("runway.yaml", encoder.encode(runway.toString()));

  // The line packages: needed by what the runway names now, offered by the table.
  const needed = linePackagesNamed(runway);
  const offered = new Set(
    CREATE_SURFACES.flatMap((surface) =>
      surface.linePackage === undefined ? [] : [surface.linePackage],
    ),
  );
  const workspace = documentOf(files, "pnpm-workspace.yaml");
  const catalog = workspace?.getIn(["catalogs", "stackra"]);
  // `catalogMode: strict` takes only catalog specs; a workspace without the `stackra` catalog gets the exact version.
  const spec = isMap(catalog) ? "catalog:stackra" : app.stackraVersion;
  if (workspace !== undefined && isMap(catalog)) {
    const missing = [...needed].filter((name) => !catalog.has(name));
    for (const name of missing) addToCatalog(workspace, catalog, name, app.stackraVersion);
    if (missing.length > 0) out.set("pnpm-workspace.yaml", encoder.encode(workspace.toString()));
  }
  const manifestBytes = files.get("package.json");
  if (manifestBytes !== undefined) {
    const manifest = JSON.parse(decoder.decode(manifestBytes)) as Record<string, unknown>;
    out.set(
      "package.json",
      encoder.encode(
        `${JSON.stringify(withLinePackages(manifest, needed, offered, spec), null, 2)}\n`,
      ),
    );
  }
  return out;
}
