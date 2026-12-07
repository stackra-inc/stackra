/**
 * Stackra file contract:
 * Purpose: `starterFiles(files, options)`, the files of a new app from a starter's files: the chosen profile's
 *          included paths, less its excluded ones, with its overlays, the rename list applied to every text file in one
 *          pass (`renameText`: a name that holds a placeholder stays itself), catalog `stackra` pinned to
 *          the CLI's exact version (and packed tarballs as pnpm overrides), the Stackra registry line of each Stackra
 *          scope (`ITEM_SCOPES`: `@stackra`, `@stackra-pro`) in `.npmrc` when the starter's own `.npmrc` does not map
 *          it (with `options.registry`, that registry, and every scope line the starter maps to the default host moves
 *          to it), and the app's name, key and scope in its spelling list (`spellingWords`). `options.include` adds
 *          the starter paths a chosen surface brings beyond the profile (the mobile app's assets, STA-3662).
 *          Each service's tsconfig.json gets the Encore `paths` of its package.json `imports` (`encoreTsconfig`,
 *          STA-2794), so `stackra dev` can start Encore whatever the starter's tsconfig says.
 *          `stackra.starter.yaml`, `starter/` and `pnpm-lock.yaml` are never written: the install resolves fresh.
 *          Nor is `.infisical.yaml`: it binds the template's own Infisical project, never the app's (STA-2027). Nor
 *          is a `.github/workflows/starter-*.yml` workflow: the starter repository's own CI, such as its create smoke
 *          test, which checks the template itself and has no meaning in an app (STA-2829).
 * Boundary: pure; returns the files and writes nothing. Refuses a manifest that does not match `StarterManifest`, an
 *           unknown profile, an overlay whose source is missing, and a starter `.npmrc` that maps a Stackra scope to a
 *           public registry (`isPublicNpmRegistry`: anyone can publish `@stackra/*` there).
 * Runtime: node
 * Governing contract: ADR 0515 (decisions 3 to 5); ADR 0453 (decisions 4 and 10); STA-1952 spec FR-006 and FR-007;
 *                     STA-2859 (`exclude`); STA-2877 plan items A14 (the single-pass rename) and A16 (the app's
 *                     words); STA-2900 (dependency confusion: a Stackra scope never maps to a public registry).
 */
import { matchesGlob } from "node:path";

import { isMap, parse, parseDocument } from "yaml";

import { ITEM_SCOPES } from "#node/constants/item-scopes.constant";
import { REGISTRY_ORIGIN_DEFAULT } from "#node/constants/registry-origin-default.constant";
import { renameText } from "#node/create/functions/rename-text.function";
import { spellingWords } from "#node/create/functions/spelling-words.function";
import { encoreTsconfig } from "#node/encore/functions/encore-tsconfig.function";
import type { StarterManifest } from "#node/create/types/starter-manifest.type";
import type { StarterOptions } from "#node/create/types/starter-options.type";
import { isPublicNpmRegistry } from "#node/functions/public-npm-registry.function";

/** The starter manifest's path. */
const MANIFEST = "stackra.starter.yaml";

/** The path with each segment's leading dot dropped: `path.matchesGlob` never matches dotfiles with `*` or `**`. */
const undot = (path: string): string => path.replaceAll(/(^|\/)\./g, "$1");

/** Whether one of `globs` matches `path`, dot segments included. */
const matches = (path: string, globs: readonly string[] | undefined): boolean =>
  (globs ?? []).some((glob) => matchesGlob(undot(path), undot(glob)));

/** The starter repository's own workflows: `.github/workflows/starter-<name>.yml` (or `.yaml`). */
const STARTER_WORKFLOW = /^\.github\/workflows\/starter-[^/]+\.ya?ml$/;

/** A file of the starter, or of its own tooling, CI or vault binding, that an app never gets. */
const NEVER = (path: string) =>
  path === MANIFEST ||
  path === "pnpm-lock.yaml" ||
  path === ".infisical.yaml" ||
  path.startsWith("starter/") ||
  STARTER_WORKFLOW.test(path);

const decoder = new TextDecoder("utf-8", { fatal: true });
const encoder = new TextEncoder();

/** The bytes as text, or undefined for a binary file. */
function text(bytes: Uint8Array): string | undefined {
  if (bytes.includes(0)) return undefined;
  try {
    return decoder.decode(bytes);
  } catch {
    return undefined;
  }
}

/** Whether the value is a list of strings. */
const strings = (list: unknown): boolean =>
  Array.isArray(list) && list.every((item) => typeof item === "string");

/** The manifest, checked. */
function readManifest(files: ReadonlyMap<string, Uint8Array>): StarterManifest {
  const bytes = files.get(MANIFEST);
  if (bytes === undefined) throw new Error(`the starter has no ${MANIFEST}`);
  const value = parse(text(bytes) ?? "") as Partial<StarterManifest> | null;
  if (
    value?.version !== 1 ||
    !Array.isArray(value.rename) ||
    !value.rename.every((row) => typeof row?.from === "string" && typeof row.to === "string") ||
    typeof value.profiles !== "object" ||
    value.profiles === null ||
    !Object.values(value.profiles).every(
      (profile) =>
        strings(profile?.include) &&
        (profile.exclude === undefined || strings(profile.exclude)) &&
        (profile.overlay === undefined ||
          Object.values(profile.overlay).every((source) => typeof source === "string")),
    )
  )
    throw new Error(
      `${MANIFEST} is not a version 1 starter manifest (rename, profiles.<name>.include, optional exclude)`,
    );
  return value as StarterManifest;
}

/** `pnpm-workspace.yaml` with catalog `stackra` pinned and the tarball overrides, comments kept. */
function pinWorkspace(source: string, options: StarterOptions): string {
  const document = parseDocument(source);
  const catalog = document.getIn(["catalogs", "stackra"]);
  if (isMap(catalog))
    for (const pair of catalog.items) pair.value = document.createNode(options.stackraVersion);
  for (const [name, spec] of Object.entries(options.tarballs ?? {}))
    document.setIn(["overrides", name], spec);
  return document.toString();
}

/**
 * The Stackra registry's origins as one pattern, each with or without its final `/`: the default host and the stackra
 * host it still answers on, permanently (STA-2892), so a starter whose `.npmrc` names the older host moves too.
 */
const DEFAULT_ORIGIN = `(?:${[REGISTRY_ORIGIN_DEFAULT, "https://npm.stackra.figentra.com/"]
  .map((origin) => origin.replace(/\/$/, "").replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  .join("|")})/?`;

/** A scope line of `.npmrc` that maps a scope to the default Stackra registry. */
const DEFAULT_SCOPE_LINE = new RegExp(
  `^([ \\t]*@[^:\\s]+:registry[ \\t]*=[ \\t]*)${DEFAULT_ORIGIN}[ \\t]*$`,
  "gm",
);

/** `.npmrc` with every scope the starter maps to the default Stackra registry mapped to `registry` instead. */
const moveRegistry = (npmrc: string, registry: string): string =>
  npmrc.replace(DEFAULT_SCOPE_LINE, (_, head: string) => `${head}${registry}`);

/**
 * Gives each service of the app (a `package.json` with `stackra.tier: "service"` and `imports`) the tsconfig `paths`
 * Encore needs to parse it (`encoreTsconfig`): Encore ignores package.json `imports` and reads `paths` only from the
 * service's own tsconfig.json, so a starter whose service tsconfig only extends a preset would make an app that
 * `stackra dev` cannot start (STA-2794). A service without a tsconfig.json, or whose files do not parse, is left alone.
 */
function encoreServices(out: Map<string, Uint8Array>): void {
  for (const [path, bytes] of out) {
    if (path !== "package.json" && !path.endsWith("/package.json")) continue;
    const folder = path.slice(0, -"package.json".length);
    const tsconfig = out.get(`${folder}tsconfig.json`);
    if (tsconfig === undefined) continue;
    try {
      const pkg = JSON.parse(text(bytes) ?? "") as {
        imports?: unknown;
        stackra?: { tier?: unknown };
      };
      if (pkg.stackra?.tier !== "service" || pkg.imports === undefined) continue;
      out.set(
        `${folder}tsconfig.json`,
        encoder.encode(encoreTsconfig(text(tsconfig) ?? "", pkg.imports)),
      );
    } catch {
      continue;
    }
  }
}

/**
 * The files of the app.
 *
 * @param files - the starter's files by POSIX path.
 * @param options - the profile, the names and the `@stackra/*` version.
 * @throws Error when the manifest is malformed, the profile unknown, an overlay source missing or a Stackra scope
 *         mapped to a public registry in the starter's `.npmrc`.
 * @example
 * starterFiles(readStarter("./template"), { profile: "minimal", name: "acme", scope: "@acme", stackraVersion: "0.5.1" });
 */
export function starterFiles(
  files: ReadonlyMap<string, Uint8Array>,
  options: StarterOptions,
): Map<string, Uint8Array> {
  const manifest = readManifest(files);
  const profile = manifest.profiles[options.profile];
  if (profile === undefined)
    throw new Error(
      `the starter has no profile ${options.profile}; it has ${Object.keys(manifest.profiles).join(", ")}`,
    );
  const key = options.name.replaceAll(/[^a-z0-9]/g, "");
  const values: Record<string, string> = { name: options.name, scope: options.scope, key };
  const renames = manifest.rename.map(({ from, to }) => ({
    from,
    to: to.replaceAll(/\{(name|scope|key)\}/g, (_, token: string) => values[token] ?? ""),
  }));

  const picked = new Map<string, Uint8Array>();
  for (const [path, bytes] of files)
    if (
      !NEVER(path) &&
      ((matches(path, profile.include) && !matches(path, profile.exclude)) ||
        // A chosen surface's own paths (the mobile app's assets, STA-3662) come whatever the profile left out.
        matches(path, options.include))
    )
      picked.set(path, bytes);
  // An overlay is written even over an excluded path: it is the profile's own file for that target.
  for (const [target, source] of Object.entries(profile.overlay ?? {})) {
    const bytes = files.get(source);
    if (bytes === undefined) throw new Error(`overlay ${target}: the starter has no ${source}`);
    picked.set(target, bytes);
  }

  const out = new Map<string, Uint8Array>();
  for (const [path, bytes] of picked) {
    let body = text(bytes);
    if (body === undefined) {
      out.set(path, bytes);
      continue;
    }
    // One pass, not one rule after another: a later rule must never rewrite what an earlier one wrote (L23).
    body = renameText(body, renames);
    if (path === "pnpm-workspace.yaml") body = pinWorkspace(body, options);
    out.set(path, encoder.encode(body));
  }
  encoreServices(out);
  // Each Stackra scope the starter's `.npmrc` leaves unmapped gets the registry line (the chosen registry, else the
  // Stackra registry); one it maps keeps its own line (a local registry, a mirror; a line on the default host moves to
  // the chosen registry), unless that line names a public registry: `@stackra/*` would then install from where anyone
  // can publish under the name (dependency confusion, ADR 0453).
  const own = out.has(".npmrc") ? (text(out.get(".npmrc") ?? new Uint8Array()) ?? "") : "";
  let npmrc = options.registry === undefined ? own : moveRegistry(own, options.registry);
  const registry = options.registry ?? REGISTRY_ORIGIN_DEFAULT;
  for (const scope of ITEM_SCOPES) {
    const mapped = new RegExp(`^\\s*${scope}:registry\\s*=\\s*(\\S+)\\s*$`, "m").exec(npmrc)?.[1];
    if (mapped !== undefined && isPublicNpmRegistry(mapped))
      throw new Error(
        `the starter's .npmrc maps ${scope} to ${mapped}, a public registry; Stackra packages never come from there (ADR 0453)`,
      );
    if (mapped === undefined)
      npmrc = `${npmrc}${npmrc === "" || npmrc.endsWith("\n") ? "" : "\n"}${scope}:registry=${registry}\n`;
  }
  out.set(".npmrc", encoder.encode(npmrc));
  // After the rename: the starter's placeholder entries are the name and the key by now, so only what the rename
  // could not know (a custom scope) is added, next to them (A16, L22).
  return spellingWords(out, { name: options.name, key, scope: options.scope });
}
