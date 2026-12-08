/**
 * Stackra file contract:
 * Purpose: `scaffold(options)`, renders a member from the scaffold templates (`scaffoldTemplates`: the workspace's own
 *          `tools/scaffold/templates`, else the copy shipped in `@stackra/cli`) into a monorepo (the workspace, or
 *          another with `root`): replaces the tokens ({{NAME}} {{PACKAGE}} {{PASCAL}} {{TITLE}} {{DESCRIPTION}}
 *          {{PORT}} {{CATEGORY}} {{ENTRIES}}) in contents and path names, adds the chosen optional package entries and,
 *          with `data`, the module's database folders, writes a package's `exports` and `imports`, copies the target
 *          repo's LICENSE when there is one (a product member states the app's licence, `appLicence`), names a
 *          package as `memberNaming` does, writes the npm metadata, keywords, `stackra` field and turbo tags `pnpm validate` requires
 *          (ADR 0453 decision 11, amendment of 2026-10-27), points each `catalog:` dependency at the target
 *          workspace's catalog that holds it (`retargetCatalogs`; the ones none holds come back as `missing`), then
 *          formats the result with oxfmt. Members come out in the
 *          programming model v3 shape (ADR 0294 rule R12, ADR 0295) (moved from `tools/scripts/scaffold.mjs`).
 *          A manifest the shipped copy holds as `package.json.tmpl` (STA-3711) is written as `package.json`.
 *          In an app made by `stackra create` (STA-3470): an app takes the product's name (`memberNaming`, the
 *          `{{PACKAGE}}` token), a member in a product carries no link to core's repository, the kind's workspace
 *          glob (`apps/*`) is added to `pnpm-workspace.yaml` when no glob there covers the member, oxfmt runs with
 *          the target's own install and config when it has one, and the notes name what the developer still decides
 *          (a console surface the app already has, a mobile or desktop app id). An app's `--targets`
 *          (`web,pwa,desktop`, `parseTargets`) is written to its `stackra.config.ts` `targets` list and adds each
 *          target's runtimes (`TARGET_RUNTIMES`) to `stackra.runtimes` (STA-3664). In a product with a root runway, an
 *          `app:mobile` member also gets its `mobile.<name>` entry (`member: apps/<name>`, `addMobileEntry`), which
 *          `stackra build --product` and the store workflow build from (STA-3665). A kind with its own entry set (a
 *          product UI package, STA-3669) takes `--entries` from that set, all by default, and each picked entry adds
 *          its template folder, its `./<entry>` export naming its one file, its runtime, its `#<folder>/*` alias and
 *          its dependencies; `{{CAMEL}}` and `{{CONSTANT}}` name the member in camelCase and CONSTANT_CASE.
 * Boundary: writes the one new destination directory and, when its glob is missing, one item in the target's
 *           `pnpm-workspace.yaml` (and, for a product's `app:mobile`, one entry in its root `runway.yaml`), then
 *           formats the member; with `dryRun` writes nothing and reports the glob and the entry.
 * Runtime: node
 * Governing contract: ADR 0126 (member shapes and scaffold templates); ADR 0294; ADR 0453 (decision 11); ADR 0515
 *                     (a created app renders from the shipped templates, STA-1954; an app member is added later, by
 *                     the developer, STA-3470); ADR 0436 (decision 2: a product ships packages the shell lines load;
 *                     decision 3: an app only where no shell fits); ADR 0349; ADR 0249 (decision 1:
 *                     `--targets web,pwa,desktop`); STA-3664.
 */
import crossSpawn from "cross-spawn";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative } from "node:path";

import { parse } from "yaml";

import {
  CATEGORY_NAMES,
  OPTIONAL_ENTRY_NAMES,
  PACKAGE_FOLDERS,
  categoryOf,
  npmMetadataFor,
  rootModuleOf,
  tierFor,
  turboTagsFor,
} from "@stackra/repo-checks/node";

import { appLicence } from "#node/functions/app-licence.function";
import { memberNaming } from "#node/functions/member-naming.function";
import { sorted } from "#node/functions/sorted.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import { BINARY_RE } from "#node/scaffold/constants/binary-re.constant";
import { SCAFFOLD_KINDS } from "#node/scaffold/constants/scaffold-kinds.constant";
import { SCAFFOLD_TEMPLATE_PATHS } from "#node/scaffold/constants/scaffold-template-paths.constant";
import { addMobileEntry } from "#node/scaffold/functions/add-mobile-entry.function";
import { ensureWorkspaceGlob } from "#node/scaffold/functions/ensure-workspace-glob.function";
import { TARGET_RUNTIMES } from "#node/scaffold/constants/target-runtimes.constant";
import { parseEntries } from "#node/scaffold/functions/parse-entries.function";
import { parseTargets } from "#node/scaffold/functions/parse-targets.function";
import { pickKindEntries } from "#node/scaffold/functions/pick-kind-entries.function";
import { retargetCatalogs } from "#node/scaffold/functions/retarget-catalogs.function";
import { scaffoldTemplates } from "#node/scaffold/functions/scaffold-templates.function";
import type { ScaffoldOptions } from "#node/scaffold/types/scaffold-options.type";

/** The runtime an optional package entry adds (`stackra.runtimes`, ADR 0453 decision 11). */
const ENTRY_RUNTIMES: Readonly<Record<string, string>> = {
  react: "browser",
  native: "react-native",
};
/** The runtime vocabulary of the contract header, in `stackra.runtimes` order. */
const RUNTIME_ORDER = ["isomorphic", "node", "browser", "worker", "react-native"];

/**
 * The npm metadata, keywords and `stackra` field of a new member (ADR 0453 decision 11, amendment of 2026-10-27), and
 * the turbo tags they imply. `pnpm validate` checks the same values.
 */
function memberMetadata({
  rel,
  runtimes,
  summary,
  keywords = [],
}: {
  rel: string;
  runtimes: readonly string[];
  summary: string;
  keywords?: readonly string[];
}): { fields: Record<string, unknown>; tags: string[] } {
  const category = categoryOf(rel) ?? undefined;
  const tier = (tierFor(rel) ?? "").slice("tier:".length);
  const ordered = RUNTIME_ORDER.filter((r) => runtimes.includes(r));
  const stackra = {
    kind: "package",
    tier,
    ...(category && { category }),
    runtimes: ordered,
    summary,
  };
  return {
    fields: {
      keywords: [...new Set(["stackra", ...(category ? [category] : []), ...keywords])],
      ...npmMetadataFor(rel),
      stackra,
    },
    tags: turboTagsFor(stackra),
  };
}

const NAME_RE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
// The `targets` list of an app's `stackra.config.ts`, at the start of a line: the comment above it that shows the
// future `defineApp` call is never matched.
const TARGETS_RE = /^(\s*)targets:\s*\[[^\]]*\]/m;
// Spaces tolerated: oxfmt rewrites `{{TITLE}}` inside JSX text to `{{ TITLE }}`.
const TOKEN_RE =
  /\{\{\s*(NAME|PACKAGE|PASCAL|CAMEL|CONSTANT|TITLE|DESCRIPTION|PORT|CATEGORY|ENTRIES)\s*\}\}/g;
const pascal = (n: string): string =>
  n.replaceAll(/(^|-)([a-z0-9])/g, (_, __: string, c: string) => c.toUpperCase());
/** `billing-ui` to `billingUi`, a function or variable name. */
const camel = (n: string): string => n.charAt(0) + pascal(n).slice(1);
/** `billing-ui` to `BILLING_UI`, a constant's name. */
const constantCase = (n: string): string => n.toUpperCase().replaceAll("-", "_");
const titleCase = (n: string): string =>
  n.replaceAll(/(^|-)([a-z0-9])/g, (_, s: string, c: string) => (s ? " " : "") + c.toUpperCase());

/**
 * The path a template file renders to, from its template folder: a manifest shipped as `package.json.tmpl`
 * (`SCAFFOLD_TEMPLATE_PATHS.manifest`, STA-3711) becomes the member's `package.json`; any other path is unchanged.
 * Authored templates name it `package.json` already, so both sources render the same member.
 */
const renderedPath = (path: string): string =>
  basename(path) === SCAFFOLD_TEMPLATE_PATHS.manifest ? join(dirname(path), "package.json") : path;

function* walk(dir: string): Generator<string> {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

/** Next free port in [lo, hi] not used by any `--port <n>` in root/apps/*\/package.json. */
function freePort(root: string, [lo, hi]: readonly [number, number]): number {
  const used = new Set<number>();
  const appsDir = join(root, "apps");
  if (existsSync(appsDir))
    for (const d of readdirSync(appsDir)) {
      const f = join(appsDir, d, "package.json");
      if (existsSync(f))
        for (const m of readFileSync(f, "utf8").matchAll(/--port (\d+)/g)) used.add(Number(m[1]));
    }
  for (let p = lo; p <= hi; p++) if (!used.has(p)) return p;
  throw new Error(`no free port in ${lo}-${hi}`);
}

/** ADR 0025 export shape for one entry; core is `.` built as `index`. */
const exportOf = (out: string, src: string): Record<string, string> => ({
  "@stackra/source": `./${src}`,
  types: `./dist/${out}.d.mts`,
  default: `./dist/${out}.mjs`,
});

/**
 * The exports of a new package: `[subpath, build name, source]`. No barrel is authored (ADR 0294 decision 15), so each
 * export names its entry's one public file until gen writes the barrels (STA-339); entries with no file yet have none.
 * `.` names the config class, which a host subclasses (ADR 0294 decision 19); `core/` has no file yet.
 */
const packageExports = (dir: string): [string, string, string][] => [
  [".", "index", `src/config/${dir.split("/").at(-1)}.config.ts`],
  ["./node", "node", rootModuleOf(dir) ?? ""],
];

/** A `#` alias target with the extension fallbacks `bundler` resolution needs (ADR 0233). */
const aliasOf = (dir: string): string[] => [
  `./${dir}/*`,
  `./${dir}/*.ts`,
  `./${dir}/*.tsx`,
  `./${dir}/*/index.ts`,
];

/**
 * A UI package's `imports` map: `#core/*` for its words and types, one alias per entry folder its picked entries bring
 * (`#react/*`, `#native/*`), and gen's `#stackra/*`.
 */
const uiPackageImports = (folders: readonly string[]): Record<string, string[]> => ({
  "#core/*": aliasOf("src/core"),
  ...Object.fromEntries([...new Set(folders)].map((f) => [`#${f}/*`, aliasOf(`src/${f}`)])),
  "#stackra/*": aliasOf(".stackra/gen"),
});

/** `extra` merged into the `field` map of `pkg`, sorted by name as package.json keeps it. */
function mergeDependencies(
  pkg: Record<string, unknown>,
  field: string,
  extra: Readonly<Record<string, string>>,
): void {
  if (Object.keys(extra).length === 0) return;
  const merged = { ...(pkg[field] as Record<string, string> | undefined), ...extra };
  pkg[field] = Object.fromEntries(
    Object.entries(merged).toSorted(([a], [b]) => a.localeCompare(b)),
  );
}

/** A package's `imports` map: one alias per `src/` folder it has (ADR 0294 decision 15), and gen's `#stackra/*`. */
const packageImports = (picked: readonly string[]): Record<string, string[]> => ({
  ...Object.fromEntries(
    PACKAGE_FOLDERS.map((f) => f.folder.split("/")[0] ?? "")
      .filter((f) => !OPTIONAL_ENTRY_NAMES.includes(f) || picked.includes(f))
      .map((f) => [`#${f}/*`, aliasOf(`src/${f}`)]),
  ),
  "#stackra/*": aliasOf(".stackra/gen"),
});

/** The npm links of core's repository (`npmMetadataFor`), which a member of a product repository does not carry. */
const CORE_LINKS: ReadonlySet<string> = new Set(["homepage", "bugs", "author", "repository"]);

/** Where a workspace's install puts the oxfmt binary; the format runs with the target's own when it has one. */
const OXFMT_BIN = join("node_modules", ".bin", "oxfmt");

/**
 * What the developer still decides about a new app in a product (STA-3470), as lines `stackra new` prints: a console
 * app beside a console surface the root runway already turns on (ADR 0515 decision 2, ADR 0436 decision 3), and the
 * app id a mobile or desktop template carries, which is core's until the product sets its own.
 */
function appNotes(
  root: string,
  kind: string,
  rel: string,
  product: boolean,
  mobile?: { readonly name: string; readonly added: boolean; readonly dryRun: boolean },
): string[] {
  const notes: string[] = [];
  const runway = join(root, "runway.yaml");
  if (kind === "app:console" && existsSync(runway)) {
    const surfaces: unknown = (parse(readFileSync(runway, "utf8")) as { surfaces?: unknown } | null)
      ?.surfaces;
    const shell =
      typeof surfaces === "object" && surfaces !== null && "console" in surfaces
        ? (surfaces as { console?: { shell?: unknown } }).console?.shell
        : undefined;
    if (shell !== undefined)
      notes.push(
        `runway.yaml already turns on a console surface on ${String(shell)}; it serves the services' resources ` +
          "with no app member. Keep this app for screens that shell cannot hold (ADR 0436 decision 3).",
      );
  }
  if (product && kind === "app:mobile" && mobile !== undefined)
    notes.push(
      mobile.added
        ? `runway.yaml: ${mobile.dryRun ? "would add" : "added"} mobile.${mobile.name} (member: ${rel}); set its ` +
            "identity.ios.bundleId and identity.android.package to the product's own ids (they override app.json), " +
            "its eas.project and its stores before the first build; stackra build --product then builds it"
        : `runway.yaml already has mobile.${mobile.name}: set member: ${rel} there to build this app with ` +
            "stackra build --product",
    );
  else if (product && kind === "app:mobile")
    notes.push(
      `set ios.bundleIdentifier and android.package in ${rel}/app.json to the product's own id before the first build`,
    );
  if (product && kind === "app:desktop")
    notes.push(
      `set appId in ${rel}/electron-builder.yml to the product's own id before the first build`,
    );
  return notes;
}

/**
 * Renders a template and returns the destination dir and the relative file list. With `dryRun` nothing is written and
 * `format` is skipped. `root` is the target repo root; templates come from `home`'s own `tools/scaffold/templates`,
 * else from the copy `@stackra/cli` ships.
 *
 * @param options - the kind, name, target and flags.
 * @returns the destination, its path from `root`, the files, the `name@catalog:<name>` dependencies no catalog of
 *          the target workspace holds (empty on a dry run), the workspace glob added (or, on a dry run, that would be)
 *          to `pnpm-workspace.yaml`, and the notes for the developer.
 * @throws Error on an unknown kind, a bad name, a missing description, summary or category, an existing folder, or a
 *         `--targets` the kind does not take.
 * @example
 * scaffold({ kind: "app:docs", name: "handbook", description: "A handbook.", summary: "Use it for docs.", dryRun: true });
 */
export function scaffold({
  kind,
  name,
  home = workspaceRoot(process.cwd()),
  root = home,
  category,
  // No default: an absent `--entries` gives a UI package every entry, while an empty list picks none.
  entries,
  data = false,
  description,
  summary,
  keywords = [],
  title,
  port,
  scope,
  targets: targetsFlag,
  dryRun = false,
  format = true,
}: ScaffoldOptions): {
  dest: string;
  rel: string;
  files: string[];
  missing: string[];
  workspace: string | undefined;
  notes: string[];
} {
  const spec = SCAFFOLD_KINDS[kind];
  if (!spec)
    throw new Error(`unknown kind "${kind}" — one of: ${Object.keys(SCAFFOLD_KINDS).join(", ")}`);
  if (!NAME_RE.test(name ?? ""))
    throw new Error(
      `invalid name "${name}" — kebab-case, lowercase letters and digits, starts with a letter`,
    );
  if (spec.noHyphen && name.includes("-"))
    throw new Error(
      `invalid name "${name}" — ${kind} names cannot contain hyphens (Android package segment)`,
    );
  if (data && !spec.data) throw new Error(`--data applies to package only, not ${kind}`);
  // A kind with a default category (a UI package: `experience`) takes it when `--category` is not given.
  const categoryDir = category ?? spec.defaultCategory;
  if (spec.category && !CATEGORY_NAMES.includes(categoryDir ?? ""))
    throw new Error(`--category is required, one of: ${CATEGORY_NAMES.join(", ")}`);
  if (!description?.trim())
    throw new Error(
      '--description is required: one sentence, for example --description "Retries with backoff." It becomes the package.json description and opens README.md and AGENTS.md',
    );
  if (!summary?.trim() || summary.trim() === description.trim())
    throw new Error(
      "--summary is required: one sentence for agents on when to reach for the member, not the description (package.json stackra.summary, ADR 0453 decision 11)",
    );
  if (!existsSync(root) || !statSync(root).isDirectory())
    throw new Error(`--repo ${root} is not a directory`);
  const picked = kind === "package" ? parseEntries(entries) : [];
  // Checked before anything is written: an unknown target, or `--targets` on a kind without any, writes nothing.
  const targets = parseTargets(kind, targetsFlag);
  // A kind with its own entry set (a UI package): the entries `--entries` names from it, every one by default.
  const ownPicked = spec.entries === undefined ? [] : pickKindEntries(spec.entries, entries);
  const ownEntries = ownPicked.flatMap((e) => {
    const entry = spec.entries?.[e];
    return entry === undefined ? [] : [{ name: e, ...entry }];
  });
  const templates = scaffoldTemplates(home);

  const rel = spec.dest(name, categoryDir);
  const dest = join(root, rel);
  if (existsSync(dest)) throw new Error(`${rel} already exists`);

  // An app made by `stackra create` lists no `apps/*` (ADR 0515 decision 1): without the glob the member is not part
  // of the workspace and `pnpm install` never links it. Read before anything is written, so a refusal writes nothing.
  const workspace = join(root, "pnpm-workspace.yaml");
  const glob = existsSync(workspace)
    ? ensureWorkspaceGlob(readFileSync(workspace, "utf8"), rel, spec.workspace)
    : undefined;
  // A package exports its config class and root module; a UI package one `./<entry>` per picked entry.
  const exported: [string, string, string][] =
    kind === "package"
      ? packageExports(rel)
      : ownEntries.map((e): [string, string, string] => [`./${e.name}`, e.name, e.source]);
  // Both are libraries: exports and imports written, the package's name, a LICENSE.
  const library = kind === "package" || spec.entries !== undefined;
  const app = kind.startsWith("app:");
  // The name `stackra new package` would give: `@figentra/<name>` (an app) or `@stackra/<name>` in core, the
  // product's name in a product. A tooling preset keeps its `@stackra/<name>-config`.
  const naming = memberNaming(root, app ? "app" : "package", name, scope);
  const product = naming.stackraVersion !== "workspace:*";
  // A product's phone app is a root runway entry too: the build and the store workflow read it (STA-3665).
  const runwayFile = join(root, "runway.yaml");
  const mobileEntry =
    product && kind === "app:mobile" && existsSync(runwayFile)
      ? addMobileEntry(readFileSync(runwayFile, "utf8"), name, title ?? titleCase(name))
      : undefined;
  const notes = app
    ? appNotes(
        root,
        kind,
        rel,
        product,
        mobileEntry === undefined ? undefined : { name, added: mobileEntry.added, dryRun },
      )
    : [];
  const tokens: Record<string, string> = {
    NAME: name,
    PACKAGE: kind === "tooling" ? `@stackra/${name}-config` : naming.packageName,
    PASCAL: pascal(name),
    CAMEL: camel(name),
    CONSTANT: constantCase(name),
    TITLE: title ?? titleCase(name),
    DESCRIPTION: description,
    PORT: String(port ?? (spec.ports ? freePort(root, spec.ports) : "")),
    CATEGORY: categoryDir ?? "",
    ENTRIES: exported
      .map(([, out, src]) => `${JSON.stringify(out)}: ${JSON.stringify(src)}`)
      .join(", "),
  };
  const fill = (text: string, escape: boolean): string =>
    text.replace(TOKEN_RE, (_, k: string) =>
      escape && (k === "DESCRIPTION" || k === "TITLE")
        ? JSON.stringify(tokens[k]).slice(1, -1)
        : (tokens[k] ?? ""),
    );

  const sources = [
    join(templates, spec.tpl),
    ...picked.map((e) => join(templates, "packages/entries", e)),
    ...ownEntries.map((e) => join(templates, e.tpl)),
    ...(data ? [join(templates, "packages/data")] : []),
  ];
  const files: string[] = [];
  for (const tplDir of sources)
    for (const src of walk(tplDir)) {
      const out = fill(renderedPath(relative(tplDir, src)), false);
      files.push(out);
      if (dryRun) continue;
      const target = join(dest, out);
      mkdirSync(dirname(target), { recursive: true });
      // Images and fonts hold no tokens and would be corrupted by a text round trip.
      if (BINARY_RE.test(out)) copyFileSync(src, target);
      else writeFileSync(target, fill(readFileSync(src, "utf8"), /\.jsonc?$/.test(out)));
    }
  const licensed = library || kind === "tooling";
  // The app's own licence choice (the root package.json's `license`, from `stackra create --license`), or undefined
  // for a target that states none, such as an empty folder given to `--repo`.
  const appLicense = appLicence(root);
  // The LICENSE comes from the target repo. Only a target that states no licence borrows the LICENSE of the workspace
  // this runs in: an app that chose one keeps its own text, so `--repo <an UNLICENSED app>` run from another workspace
  // never copies that workspace's licence text into the app ("LICENSE differs from the root LICENSE"). An app made
  // UNLICENSED therefore has no LICENSE to copy, its member gets none (copying a missing file threw ENOENT) and it
  // states the app's licence instead (R3 of the 0.34.0 CLI test matrix).
  const licenceSource = licensed
    ? [join(root, "LICENSE"), ...(appLicense === undefined ? [join(home, "LICENSE")] : [])].find(
        (path) => existsSync(path),
      )
    : undefined;
  if (licenceSource !== undefined) files.push("LICENSE");
  let missing: string[] = [];
  if (!dryRun) {
    const file = join(dest, "package.json");
    const pkg = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    if (library) {
      pkg["exports"] = {
        ...Object.fromEntries(exported.map(([key, out, src]) => [key, exportOf(out, src)])),
        // Static files at the package root (ADR 0177 and ADR 0234, amendments of 2026-10-21).
        "./assets/*": "./assets/*",
      };
      pkg["imports"] =
        kind === "package"
          ? packageImports(picked)
          : uiPackageImports(ownEntries.map((e) => e.folder));
      // What each picked entry needs beyond the template: react-router for the console, react-native for native.
      for (const field of ["peerDependencies", "devDependencies"] as const)
        mergeDependencies(
          pkg,
          field,
          Object.assign({}, ...ownEntries.map((e) => e[field] ?? {})) as Record<string, string>,
        );
      // The name `stackra new package` gives the same member: `@stackra/<name>` here, the product's name in a product.
      pkg["name"] = naming.packageName;
    }
    // A product member states the app's licence (the root package.json's, from `stackra create --license`), as
    // `stackra new package` does; a `@stackra/*` member keeps the template's MIT.
    if (licensed && appLicense !== undefined && !String(pkg["name"] ?? "").startsWith("@stackra/"))
      pkg["license"] = appLicense;
    const { fields, tags } = memberMetadata({
      rel,
      runtimes: [
        ...spec.runtimes,
        // Each chosen target's runtimes: the desktop target's main process runs on node (STA-3664).
        ...(targets ?? []).flatMap((target) => TARGET_RUNTIMES[target] ?? []),
        ...picked.map((e) => ENTRY_RUNTIMES[e]).filter((r): r is string => Boolean(r)),
        ...ownEntries.map((e) => e.runtime),
      ],
      summary: summary.trim(),
      keywords: (Array.isArray(keywords) ? keywords : String(keywords).split(","))
        .map((k: string) => k.trim())
        .filter(Boolean),
    });
    // A product's member links to the product's repository, which core cannot know: it gets none of core's links.
    const own = product
      ? Object.fromEntries(Object.entries(fields).filter(([key]) => !CORE_LINKS.has(key)))
      : fields;
    // oxfmt sorts the keys into package.json order when it formats the member.
    Object.assign(pkg, own);
    // The templates name core's catalogs; a product keeps the same packages under its own catalog names.
    const retargeted = existsSync(workspace)
      ? retargetCatalogs(pkg, readFileSync(workspace, "utf8"))
      : { manifest: pkg, missing: [] };
    missing = retargeted.missing;
    writeFileSync(file, `${JSON.stringify(retargeted.manifest, null, 2)}\n`);
    const turbo = join(dest, "turbo.jsonc");
    writeFileSync(
      turbo,
      readFileSync(turbo, "utf8").replace(
        /"tags"\s*:\s*\[[^\]]*\]/,
        `"tags": ${JSON.stringify(tags)}`,
      ),
    );
    // The chosen targets replace the template's list in the app definition gen reads (ADR 0295 decision 2). A
    // workspace's own template without the list cannot take them, so the note says where they go.
    if (targetsFlag !== undefined && targets !== undefined) {
      const config = join(dest, "stackra.config.ts");
      const source = existsSync(config) ? readFileSync(config, "utf8") : undefined;
      if (source !== undefined && TARGETS_RE.test(source))
        writeFileSync(
          config,
          source.replace(
            TARGETS_RE,
            (_, indent: string) => `${indent}targets: ${JSON.stringify(targets)}`,
          ),
        );
      else
        notes.push(
          `set \`targets: ${JSON.stringify(targets)}\` in ${rel}/stackra.config.ts: its template holds no targets list`,
        );
    }
    if (licenceSource !== undefined) copyFileSync(licenceSource, join(dest, "LICENSE"));
    if (glob?.added !== undefined) writeFileSync(workspace, glob.text);
    if (mobileEntry?.added === true) writeFileSync(runwayFile, mobileEntry.text);
    if (format) {
      // The target's own oxfmt and config when it has an install (a product rendered into with `--repo` from core
      // formats as the product does), else the workspace's the command runs in.
      const formatter = existsSync(join(root, OXFMT_BIN)) ? root : home;
      // cross-spawn, so `pnpm.cmd` starts on Windows (STA-2899).
      const run = crossSpawn.sync("pnpm", ["exec", "oxfmt", "--write", dest], {
        cwd: formatter,
        stdio: "inherit",
      });
      if (run.error !== undefined) throw run.error;
      if (run.status !== 0)
        throw new Error(`pnpm exec oxfmt --write ${dest} exited ${run.status ?? "on a signal"}`);
    }
  }
  return { dest, rel, files: sorted(files), missing, workspace: glob?.added, notes };
}
