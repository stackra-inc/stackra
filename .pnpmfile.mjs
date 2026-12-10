/**
 * Stackra file contract:
 * Purpose: the workspace pnpmfile; its one hook, `beforePacking`, drops a member's `#` subpath `imports` map from the
 *          package.json that `pnpm pack` and `pnpm publish` put in the tarball. In the repo the map points into `src`
 *          with fallback arrays (ADR 0006), which publint refuses; tsdown bundles every `#` import, so `dist` never
 *          names one and the published package does not need the map. A `dist` file that still imports a `#`
 *          specifier fails the pack instead of shipping a package that cannot resolve it. A member that ships its
 *          source instead (an `exports` target or `main` names a module under `src/`, as a shell line under templates/
 *          does) keeps the map, because its shipped files still import `#src/…` (ADR 0233 forbids climbing two
 *          folders instead): each fallback-array pattern is expanded into exact entries, one per shipped file, taking
 *          the first target that names a file on disk, just as the fallback would (STA-4057). It also drops the repo-only
 *          `@stackra/source` export condition (it points into `src`, which a consumer never resolves) from `exports`.
 *          A Stackra package (a `stackra` field of kind `package`, any tier but `config`, with a code entry) packs
 *          only with its `stackra.manifest.json` on disk and in `files`: a host's gen reads it under `node_modules`
 *          (STA-1362). A data-only package (no `exports`, no `main`) has no module, so gen writes none.
 *          A package with a `files` list packs without its tests: the hook adds the `!` exclusions of
 *          `TEST_EXCLUDES` (`__tests__`, `__fixtures__`, `*.test.*`, …) to it. Then it reads every file the tarball
 *          would hold and refuses to pack one that is still a test file or holds a secret-shaped string (a private
 *          key block, a JWT, a payment, cloud or Git host key: `tools/scripts/pack-content.mjs`), naming the file,
 *          the line and the kind of string (STA-2917).
 * Boundary: rewrites the packed manifest only; the package.json on disk is unchanged. Installs are not hooked. It never
 *           generates the manifest: `stackra gen --manifests` writes it and it is committed (ADR 0294 decision 10).
 *           Imports node built-ins only, since pnpm loads this file before any install. `pack-content.mjs` is loaded
 *           on the first pack, not at load time: the testbed's `pnpm fetch` (the testbed-image workflow, the host
 *           image's agent component, `testbed-agent.sh`) copies this file alone, without `tools/`, and must still
 *           load it. A pack that cannot find the helper fails; it never packs unscanned.
 * Runtime: node
 * Governing contract: ADR 0177 (PK4 release checks: publint, attw, packed-tarball smoke); ADR 0006 (`#` imports);
 *                     ADR 0453 (publishing to the Stackra registry packs through this hook); ADR 0294 (decisions 10
 *                     and 22: the committed manifest); ADR 0158 and STA-1308 (a package ships its manifest);
 *                     ADR 0022 and STA-2917 (tests stay in the repo); ADR 0233 and STA-4057 (a source-shipping
                     member keeps exact `#` imports).
 * Secrets: forbidden.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative, sep } from "node:path";

/** Where the pack-content helpers sit, relative to this file. */
const PACK_CONTENT = "./tools/scripts/pack-content.mjs";

/** The pack-content module once the first pack has loaded it. */
let packContent;

/**
 * The pack-content helpers (`TEST_EXCLUDES`, `packFindings`), loaded synchronously on first use (`require` of an ES
 * module, node 22.12 and later) so that loading this file needs nothing but node built-ins.
 * @throws when `tools/scripts/pack-content.mjs` is not next to this file: a pack must not go ahead unscanned.
 */
function packContentModule() {
  if (packContent) return packContent;
  try {
    packContent = createRequire(import.meta.url)(PACK_CONTENT);
  } catch (error) {
    if (error?.code !== "MODULE_NOT_FOUND" && error?.code !== "ERR_MODULE_NOT_FOUND") throw error;
    throw new Error(
      `the pack hook needs ${PACK_CONTENT} next to .pnpmfile.mjs to scan the tarball (STA-2917)`,
      { cause: error },
    );
  }
  return packContent;
}

/** The repo-only export condition that resolves a member to its `src` (workspace and tests only). */
const SOURCE_CONDITION = "@stackra/source";

/** `exports` with every `@stackra/source` condition removed, at any depth; strings and arrays keep their shape. */
function withoutSource(exports) {
  if (Array.isArray(exports)) return exports.map(withoutSource);
  if (exports === null || typeof exports !== "object") return exports;
  return Object.fromEntries(
    Object.entries(exports)
      .filter(([key]) => key !== SOURCE_CONDITION)
      .map(([key, value]) => [key, withoutSource(value)]),
  );
}

/** The manifest gen writes at a member root; a host's gen reads a dependency's under `node_modules`. */
const MANIFEST_FILE = "stackra.manifest.json";

/**
 * Refuses to pack a Stackra package without its manifest: one whose `stackra` field is of kind `package` (a missing
 * kind is a package) in any tier but `config` (the tooling presets have no `stackra.config.ts`, so gen writes none).
 * @throws when `stackra.manifest.json` is missing from `dir`, or `files` is set and leaves it out of the tarball.
 */
function requireManifest(pkg, dir) {
  const { stackra } = pkg;
  if (!stackra || (stackra.kind ?? "package") !== "package" || stackra.tier === "config") return;
  // A data-only package (no `exports`, no `main`) has no module; gen writes none.
  if (pkg.exports === undefined && pkg.main === undefined) return;
  if (!existsSync(join(dir, MANIFEST_FILE)))
    throw new Error(
      `${pkg.name}: no ${MANIFEST_FILE} to pack; run \`stackra gen --manifests\` for this member and commit it`,
    );
  if (Array.isArray(pkg.files) && !pkg.files.includes(MANIFEST_FILE))
    throw new Error(`${pkg.name}: package.json \`files\` leaves out ${MANIFEST_FILE}; add it`);
}

/** A line of built code that imports or re-exports a `#` specifier; comment lines are skipped before this runs. */
const HASH_IMPORT =
  /^\s*(?:(?:import|export)\b[^"'`]*|\}\s*)from\s*["']#|^\s*import\s*["']#|\bimport\(\s*["']#/;

/** Built files under `dist` (recursively) whose lines import a `#` specifier, as paths relative to `dir`. */
function hashImportsIn(dir) {
  let names;
  try {
    names = readdirSync(join(dir, "dist"), { recursive: true });
  } catch {
    return []; // no dist: nothing built, nothing that could name a `#` specifier
  }
  return names
    .filter((name) => /\.(?:mjs|js|d\.mts|d\.ts)$/.test(name))
    .filter((name) =>
      readFileSync(join(dir, "dist", name), "utf8")
        .split("\n")
        .some((line) => !/^\s*(?:\*|\/\/|\/\*)/.test(line) && HASH_IMPORT.test(line)),
    )
    .map((name) => join("dist", name));
}

/**
 * `files` with the test exclusions added once each (`TEST_EXCLUDES`); `pkg` itself when it has no `files` list or
 * already names every exclusion.
 */
function withoutTests(pkg) {
  if (!Array.isArray(pkg.files)) return pkg;
  const missing = packContentModule().TEST_EXCLUDES.filter((entry) => !pkg.files.includes(entry));
  return missing.length === 0 ? pkg : { ...pkg, files: [...pkg.files, ...missing] };
}

/**
 * The manifest to pack for the member in `dir`: `pkg` without its `imports` map, without the `@stackra/source`
 * export condition and, with a `files` list, without its tests (`withoutTests`).
 * @throws when a built file in `dist` still imports a `#` specifier, which the published package could not resolve,
 *         when a Stackra package has no `stackra.manifest.json` to ship (`requireManifest`), or when a file the
 *         tarball would hold is a test file or holds a secret-shaped string (`packFindings`).
 */
function packedManifest(pkg, dir) {
  const published = withoutTests(withoutRepoFields(pkg, dir));
  const findings = packContentModule().packFindings(published, dir);
  if (findings.length > 0)
    throw new Error(
      `${pkg.name}: refusing to pack a test file or a secret-shaped string (STA-2917):\n  ${findings.join("\n  ")}`,
    );
  return published;
}

/** A module file: what an `exports` target or `main` names when a member ships its source. */
const SOURCE_MODULE = /^(?:\.\/)?src\/.+\.(?:[cm]?[jt]sx?)$/;

/** Every string target of an `exports` value (a string, an array or a nested conditions object), at any depth. */
function exportTargets(exports) {
  if (typeof exports === "string") return [exports];
  if (Array.isArray(exports)) return exports.flatMap(exportTargets);
  if (exports === null || typeof exports !== "object") return [];
  return Object.values(exports).flatMap(exportTargets);
}

/**
 * Whether the published manifest ships source: a published `exports` target (the `@stackra/source` condition already
 * removed) or `main` names a module under `src/`. Such a package is not bundled, so its files still import `#…`.
 */
function shipsSource(published) {
  return [...exportTargets(published.exports), published.main ?? ""].some((target) =>
    SOURCE_MODULE.test(target),
  );
}

/** Folders a packed tarball never holds a module from (the `TEST_EXCLUDES` folders, ADR 0022). */
const TEST_SEGMENT =
  /(?:^|\/)(?:__tests__|__fixtures__|__snapshots__|__mocks__)(?:\/|$)|\.(?:test|spec|test-d|bench)\./;

/** Files under `dir/base` (recursively) as `./`-relative POSIX paths from `dir`, tests left out; none when absent. */
function shippedFiles(dir, base) {
  let names;
  try {
    names = readdirSync(join(dir, base), { recursive: true, withFileTypes: true });
  } catch {
    return [];
  }
  return names
    .filter((entry) => entry.isFile())
    .map((entry) => `./${relative(dir, join(entry.parentPath, entry.name)).split(sep).join("/")}`)
    .filter((file) => !TEST_SEGMENT.test(file));
}

/**
 * `imports` with every fallback array resolved against the files on disk, so the published map has no array (publint
 * refuses one) and still resolves every specifier the shipped source uses. A `#x/*` pattern whose value is an array
 * becomes one exact `#x/<path>` entry per shipped file a target names, the first target that names a file winning (the
 * fallback's order); an exact key with an array keeps its first target that is a file. Single-target entries are kept
 * as they are. Keys come out sorted, so the tarball is the same on every pack.
 */
function exactImports(imports, dir) {
  const out = {};
  for (const [key, value] of Object.entries(imports)) {
    if (!Array.isArray(value)) {
      out[key] = value;
      continue;
    }
    const targets = value.filter((target) => typeof target === "string");
    if (!key.includes("*")) {
      const hit = targets.find((target) => existsSync(join(dir, target)));
      if (hit) out[key] = hit;
      continue;
    }
    const [keyHead, keyTail] = key.split("*");
    for (const target of targets) {
      if (!target.includes("*")) continue;
      const [head, tail] = target.split("*");
      const base = head.slice(0, head.lastIndexOf("/") + 1);
      for (const file of shippedFiles(dir, base)) {
        if (
          !file.startsWith(head) ||
          !file.endsWith(tail) ||
          file.length < head.length + tail.length
        )
          continue;
        const name = `${keyHead}${file.slice(head.length, file.length - tail.length)}${keyTail}`;
        out[name] ??= file;
      }
    }
  }
  return Object.fromEntries(Object.entries(out).toSorted(([a], [b]) => a.localeCompare(b)));
}

/**
 * `pkg` without its `imports` map (made exact instead when it ships source, `exactImports`) and without the
 * `@stackra/source` export condition; `pkg` itself when it has neither.
 * @throws when a built file in `dist` still imports a `#` specifier, or a Stackra package has no manifest to ship.
 */
function withoutRepoFields(pkg, dir) {
  requireManifest(pkg, dir);
  const hasSource =
    pkg.exports !== undefined && JSON.stringify(pkg.exports).includes(`"${SOURCE_CONDITION}"`);
  if (!pkg.imports && !hasSource) return pkg;
  const published = { ...pkg };
  if (hasSource) published.exports = withoutSource(pkg.exports);
  // A member that ships its source keeps its `#` imports, made exact (STA-4057); nothing to bundle, nothing to scan.
  if (pkg.imports && shipsSource(published)) {
    published.imports = exactImports(pkg.imports, dir);
    return published;
  }
  if (pkg.imports) {
    const left = hashImportsIn(dir);
    if (left.length > 0) {
      throw new Error(
        `${pkg.name}: ${left.join(", ")} still import a "#" specifier; bundle it in the build (tsdown) before packing`,
      );
    }
    delete published.imports;
  }
  return published;
}

export const hooks = { beforePacking: packedManifest };
