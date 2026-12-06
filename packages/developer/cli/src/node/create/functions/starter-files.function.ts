/**
 * Stackra file contract:
 * Purpose: `starterFiles(files, options)`, the files of a new app from a starter's files: the chosen profile's
 *          included paths, less its excluded ones, with its overlays, the rename list applied to every text file in one
 *          pass (`renameText`: a name that holds a placeholder stays itself), catalog `stackra` pinned to
 *          the CLI's exact version (and packed tarballs as pnpm overrides), the Stackra registry line in `.npmrc`, and
 *          the app's name, key and scope in its spelling list (`spellingWords`).
 *          Each service's tsconfig.json gets the Encore `paths` of its package.json `imports` (`encoreTsconfig`,
 *          STA-2794), so `stackra dev` can start Encore whatever the starter's tsconfig says.
 *          `stackra.starter.yaml`, `starter/` and `pnpm-lock.yaml` are never written: the install resolves fresh.
 *          Nor is `.infisical.yaml`: it binds the template's own Infisical project, never the app's (STA-2027).
 * Boundary: pure; returns the files and writes nothing. Refuses a manifest that does not match `StarterManifest`, an
 *           unknown profile, and an overlay whose source is missing.
 * Runtime: node
 * Governing contract: ADR 0515 (decisions 3 to 5); ADR 0453 (decision 10); STA-1952 spec FR-006 and FR-007;
 *                     STA-2859 (`exclude`); STA-2877 plan items A14 (the single-pass rename) and A16 (the app's
 *                     words).
 */
import { matchesGlob } from "node:path";

import { isMap, parse, parseDocument } from "yaml";

import { STACKRA_REGISTRY_NPMRC } from "#node/constants/stackra-registry-npmrc.constant";
import { renameText } from "#node/create/functions/rename-text.function";
import { spellingWords } from "#node/create/functions/spelling-words.function";
import { encoreTsconfig } from "#node/encore/functions/encore-tsconfig.function";
import type { StarterManifest } from "#node/create/types/starter-manifest.type";
import type { StarterOptions } from "#node/create/types/starter-options.type";

/** The starter manifest's path. */
const MANIFEST = "stackra.starter.yaml";

/** The path with each segment's leading dot dropped: `path.matchesGlob` never matches dotfiles with `*` or `**`. */
const undot = (path: string): string => path.replaceAll(/(^|\/)\./g, "$1");

/** Whether one of `globs` matches `path`, dot segments included. */
const matches = (path: string, globs: readonly string[] | undefined): boolean =>
  (globs ?? []).some((glob) => matchesGlob(undot(path), undot(glob)));

/** A file of the starter, or of its own tooling or vault binding, that an app never gets. */
const NEVER = (path: string) =>
  path === MANIFEST ||
  path === "pnpm-lock.yaml" ||
  path === ".infisical.yaml" ||
  path.startsWith("starter/");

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
 * @throws Error when the manifest is malformed, the profile unknown or an overlay source missing.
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
    if (!NEVER(path) && matches(path, profile.include) && !matches(path, profile.exclude))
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
  const npmrc = out.has(".npmrc") ? (text(out.get(".npmrc") ?? new Uint8Array()) ?? "") : "";
  if (!npmrc.includes("@stackra:registry="))
    out.set(
      ".npmrc",
      encoder.encode(
        `${npmrc}${npmrc === "" || npmrc.endsWith("\n") ? "" : "\n"}${STACKRA_REGISTRY_NPMRC}`,
      ),
    );
  // After the rename: the starter's placeholder entries are the name and the key by now, so only what the rename
  // could not know (a custom scope) is added, next to them (A16, L22).
  return spellingWords(out, { name: options.name, key, scope: options.scope });
}
