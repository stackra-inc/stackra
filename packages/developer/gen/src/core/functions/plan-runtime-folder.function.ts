/**
 * Stackra file contract:
 * Purpose: `planRuntimeFolder`, the experimental planner of `.stackra/runtime/` (STA-3269, loop 1 step 7): one engine
 *          app for every service member of the repository. It writes the app file with an empty id, a package.json
 *          that pins the engine package to the exact engine version (so the engine never rewrites it or runs an
 *          install), a tsconfig whose one `paths` entry is the engine's own `~encore/*`, each service's generated
 *          engine files under `services/<service>/` and a copy of each member under `src/<member>/` (its `src/`, and
 *          its `.stackra/entry` and `.stackra/gen` renamed to `_stackra/`). In every copied code file, each `#` import
 *          (through the member's own package.json `imports`) and each relative import is rewritten to a relative path
 *          between the copies, inside its own line, and the file ends with a line-for-line source map to the real
 *          file. So no member alias needs a `paths` entry, two members that both use `#modules/*` each reach their
 *          own files, every copy sits in a non-dot folder the engine discovers and watches, and a stack trace can be
 *          mapped back to the real file. Packages are not installed again: the plan lists one `node_modules/<name>`
 *          link per package the members resolve.
 * Boundary: pure; reads the `RuntimeMember` list the node reader made and returns a `RuntimeFolderPlan`. It refuses,
 *           writing nothing: an import it cannot resolve to a copied file (`runtime_import_unresolved`), two members
 *           with one folder name (`runtime_member_name_taken`), two members that write one service folder
 *           (`runtime_service_name_taken`), one package name installed in two folders (`runtime_package_conflict`),
 *           no member that resolves the engine package (`runtime_engine_package_missing`) and an engine version that
 *           is not an exact `x.y.z` (`runtime_engine_version_inexact`). The import scan is textual (static `import`,
 *           `export … from` and `import(…)` with a string literal, outside comment lines), as gen's other scans are;
 *           an import built at run time is out of its scope. Codes and messages name no engine vendor (plan A48).
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); questionnaire sections Z (the
 *                     build folder, checks 1 to 3) and X4 (checks 1 to 5); the 2026-12-04 loop 1 plan, step 7.
 */
import { ENCORE_SERVICES_DIR } from "#core/constants/encore-services-dir.constant";
import { RUNTIME_DOT_STACKRA } from "#core/constants/runtime-dot-stackra.constant";
import { RUNTIME_FOLDER } from "#core/constants/runtime-folder.constant";
import { RUNTIME_SERVICES_DIR } from "#core/constants/runtime-services-dir.constant";
import { RUNTIME_SOURCES_DIR } from "#core/constants/runtime-sources-dir.constant";
import { emitEncoreApp } from "#core/functions/emit-encore-app.function";
import { identitySourceMap } from "#core/functions/identity-source-map.function";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { RuntimeFolderPlan } from "#core/types/runtime-folder-plan.type";
import type { RuntimePackageLink } from "#core/types/runtime-package-link.type";
import type { RuntimeMember } from "#core/types/runtime-member.type";

/** The engine's own package, which the runtime package.json pins and every service imports. */
const ENGINE_PACKAGE = "encore.dev";

/** Code files: their imports are rewritten and they end with a source map. Other copied files are copied as is. */
const CODE_FILE = /\.(?:ts|tsx|mts|js|mjs)$/;

/**
 * One import specifier in a line: `from "x"`, `import "x"` and `import("x")`. The second group is the quote, the third
 * the specifier. Lines that start a comment (`*`, `//`, `/*`) are skipped before this runs.
 */
const SPECIFIER = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])([^"'\n]+)\2/g;

/** The candidates a specifier's path may name, in order: as written, with a TypeScript extension, or an index file. */
const CANDIDATE_SUFFIXES: readonly string[] = [
  "",
  ".ts",
  ".tsx",
  ".mts",
  "/index.ts",
  "/index.tsx",
];

/** Orders planned entries by path, so the plan and the writes are stable. */
function byPath(a: { readonly path: string }, b: { readonly path: string }): number {
  if (a.path === b.path) return 0;
  return a.path < b.path ? -1 : 1;
}

/** Normalises a `/`-separated path: drops `.` and empty segments and folds `..` into its parent. */
function normalize(path: string): string {
  const out: string[] = [];
  for (const segment of path.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === ".." && out.length > 0 && out.at(-1) !== "..") out.pop();
    else out.push(segment);
  }
  return out.join("/");
}

/** The folder part of a `/`-separated path (`""` for a file at the top). */
function dirname(path: string): string {
  const index = path.lastIndexOf("/");
  return index === -1 ? "" : path.slice(0, index);
}

/** The relative path from folder `from` to path `to`, both normalised and relative to one root, `./`-prefixed. */
function relativePath(from: string, to: string): string {
  const a = from === "" ? [] : from.split("/");
  const b = to.split("/");
  let common = 0;
  while (common < a.length && common < b.length - 1 && a[common] === b[common]) common += 1;
  const up = a.slice(common).map(() => "..");
  const rest = b.slice(common);
  const joined = [...up, ...rest].join("/");
  return joined.startsWith("../") ? joined : `./${joined}`;
}

/** A refusal about a whole member or file (line 0) or about one line of a file. */
function refusal(
  code: string,
  file: string,
  line: number,
  subject: string,
  message: string,
  fix: string,
): GenError {
  return { code, file, line, column: 0, subject, message, fix };
}

/** The last segment of a member folder, which names its copy (`services/catalogue` gives `catalogue`). */
function memberName(member: RuntimeMember): string {
  return member.root.slice(member.root.lastIndexOf("/") + 1);
}

/**
 * Where a member file goes inside the runtime root: a generated engine file (`stackra-encore/<service>/…`) goes to
 * `services/<service>/…`; anything else to `src/<member>/…`, with a leading `.stackra/` renamed to `_stackra/`.
 */
function copyPathOf(member: RuntimeMember, file: string): string {
  const engine = `${ENCORE_SERVICES_DIR}/`;
  if (file.startsWith(engine)) return `${RUNTIME_SERVICES_DIR}/${file.slice(engine.length)}`;
  const renamed = file.startsWith(".stackra/")
    ? `${RUNTIME_DOT_STACKRA}/${file.slice(".stackra/".length)}`
    : file;
  return `${RUNTIME_SOURCES_DIR}/${memberName(member)}/${renamed}`;
}

/** A file found by a specifier: the member that owns it and its path relative to that member's root. */
interface Target {
  readonly member: RuntimeMember;
  readonly file: string;
}

/**
 * Finds the copied file a repository-relative path names, trying the TypeScript candidates in order, in whichever
 * member's folder holds it. A file outside every member (or not carried by the copy) is not found.
 */
function lookup(members: readonly RuntimeMember[], path: string): Target | undefined {
  const variants = [
    ...CANDIDATE_SUFFIXES.map((suffix) => `${path}${suffix}`),
    path.replace(/\.js$/, ".ts"),
    path.replace(/\.mjs$/, ".mts"),
  ];
  for (const member of members) {
    const prefix = `${member.root}/`;
    for (const variant of variants) {
      if (!variant.startsWith(prefix)) continue;
      const file = variant.slice(prefix.length);
      if (member.files.has(file)) return { member, file };
    }
  }
  return undefined;
}

/**
 * The targets of a `#` specifier through one member's package.json `imports`: an exact key wins, else the wildcard
 * key with the longest prefix, as Node picks it. Each target has its `*` replaced, in the order written.
 */
function importTargets(member: RuntimeMember, specifier: string): readonly string[] {
  const exact = member.imports[specifier];
  if (exact !== undefined) return typeof exact === "string" ? [exact] : exact;
  let best: { prefix: string; targets: readonly string[]; rest: string } | undefined;
  for (const [key, value] of Object.entries(member.imports)) {
    const star = key.indexOf("*");
    if (star === -1) continue;
    const prefix = key.slice(0, star);
    const suffix = key.slice(star + 1);
    if (!specifier.startsWith(prefix) || !specifier.endsWith(suffix)) continue;
    if (best !== undefined && best.prefix.length >= prefix.length) continue;
    const rest = specifier.slice(prefix.length, specifier.length - suffix.length);
    best = { prefix, targets: typeof value === "string" ? [value] : value, rest };
  }
  if (best === undefined) return [];
  const { rest } = best;
  return best.targets.map((target) => target.replace("*", rest));
}

/** Resolves one specifier of `file` in `member` to a copied file, `"package"` for a bare package, or undefined. */
function resolve(
  members: readonly RuntimeMember[],
  member: RuntimeMember,
  file: string,
  specifier: string,
): Target | "package" | undefined {
  if (specifier.startsWith("#")) {
    for (const target of importTargets(member, specifier)) {
      const found = lookup(members, normalize(`${member.root}/${target}`));
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (specifier.startsWith("./") || specifier.startsWith("../"))
    return lookup(members, normalize(`${member.root}/${dirname(file)}/${specifier}`));
  return "package";
}

/** The specifier a copy uses for a target copy: relative, with `.ts`/`.tsx` dropped as the bundler resolves them. */
function copySpecifier(fromCopy: string, target: Target): string {
  const to = copyPathOf(target.member, target.file).replace(/\.tsx?$/, "");
  return relativePath(dirname(fromCopy), to);
}

/**
 * Rewrites every import of one code file and appends its source map; collects a refusal per unresolved import. The
 * line count never changes before the map comment, so the map is exact for lines.
 */
function rewrite(
  members: readonly RuntimeMember[],
  member: RuntimeMember,
  file: string,
  text: string,
  errors: GenError[],
  folder: string,
): string {
  const copy = copyPathOf(member, file);
  const lines = text.split("\n");
  const rewritten = lines.map((line, index) => {
    const head = line.trimStart();
    if (head.startsWith("*") || head.startsWith("//") || head.startsWith("/*")) return line;
    return line.replace(SPECIFIER, (whole, lead: string, quote: string, specifier: string) => {
      const target = resolve(members, member, file, specifier);
      if (target === "package") return whole;
      if (target === undefined) {
        errors.push(
          refusal(
            "runtime_import_unresolved",
            `${member.root}/${file}`,
            index + 1,
            specifier,
            `The import "${specifier}" does not name a file the runtime copy carries.`,
            "Point it at a file under the member's src/ or its generated output, through its package.json imports.",
          ),
        );
        return whole;
      }
      return `${lead}${quote}${copySpecifier(copy, target)}${quote}`;
    });
  });
  // The source map names the real file relative to the copy's folder, both seen from the repository root.
  const source = relativePath(dirname(`${folder}/${copy}`), `${member.root}/${file}`);
  const ends = text.endsWith("\n");
  const body = rewritten.join("\n");
  const count = ends ? lines.length - 1 : lines.length;
  return `${body}${ends ? "" : "\n"}${identitySourceMap(count, source)}\n`;
}

/** The runtime package.json: private, ESM, and the engine package at the exact engine version only. */
function packageJson(engineVersion: string): GeneratedFile {
  const json = {
    name: "stackra-runtime",
    private: true,
    type: "module",
    description:
      "Generated by stackra gen (experimental runtime folder). Do not edit; delete it to rebuild it.",
    dependencies: { [ENGINE_PACKAGE]: engineVersion },
  };
  return { path: "package.json", content: `${JSON.stringify(json, null, 2)}\n` };
}

/**
 * The runtime tsconfig: legacy decorators as gen's apps use, and one `paths` entry, the engine's own generated folder
 * (`~encore/*` to `./encore.gen/*`), which the engine's bundler resolves only through a tsconfig path and gen's typed
 * bridge imports (`~encore/auth`; `check-encore-endpoints` asks a member for the same entry). No member alias is a
 * path: every copy imports the others by relative path. Found missing by the Compose proof (STA-3273): a self-hosted
 * image of a service that reads its auth data failed to start with `Cannot find package '~encore'`.
 */
function tsconfig(): GeneratedFile {
  const json = {
    compilerOptions: {
      target: "ES2022",
      module: "ESNext",
      moduleResolution: "Bundler",
      strict: true,
      skipLibCheck: true,
      experimentalDecorators: true,
      useDefineForClassFields: false,
      paths: { "~encore/*": ["./encore.gen/*"] },
    },
  };
  return { path: "tsconfig.json", content: `${JSON.stringify(json, null, 2)}\n` };
}

/**
 * Plans `.stackra/runtime/` for the given members.
 *
 * @param members - every service member the runtime app hosts, after `stackra gen` ran in each.
 * @param engineVersion - the exact engine version (`stackra.engine` of the root package.json, `1.58.10`).
 * @param folder - where the plan is written, relative to the repository root, so each copy's source map names its real
 *                 file from the right depth: `.stackra/runtime` (the default) or a build folder (`.stackra/build/app`).
 * @returns the files, links and source map entries to write, or the refusals that stop the write.
 * @example
 * planRuntimeFolder([catalogue, channels], "1.58.10").files.map((file) => file.path);
 * // ["encore.app", "package.json", "services/catalogue/api.ts", …, "src/channels/src/modules/shared/name.ts", …]
 */
export function planRuntimeFolder(
  members: readonly RuntimeMember[],
  engineVersion: string,
  folder: string = RUNTIME_FOLDER,
): RuntimeFolderPlan {
  const errors: GenError[] = [];
  if (!/^\d+\.\d+\.\d+$/.test(engineVersion))
    errors.push(
      refusal(
        "runtime_engine_version_inexact",
        "package.json",
        0,
        engineVersion,
        `The engine version "${engineVersion}" is not an exact version.`,
        "Set stackra.engine in the root package.json to an exact x.y.z version.",
      ),
    );

  // Folder names: one copy per member name, one engine folder per service name.
  const names = new Map<string, string>();
  const services = new Map<string, string>();
  for (const member of members) {
    const name = memberName(member);
    const taken = names.get(name);
    if (taken !== undefined)
      errors.push(
        refusal(
          "runtime_member_name_taken",
          member.root,
          0,
          name,
          `The members ${taken} and ${member.root} would share the copy folder src/${name}.`,
          "Rename one member folder: the runtime folder names each copy after its member folder.",
        ),
      );
    names.set(name, member.root);
    for (const file of member.files.keys()) {
      if (!file.startsWith(`${ENCORE_SERVICES_DIR}/`)) continue;
      const service = file.split("/")[1] ?? "";
      const owner = services.get(service);
      if (owner !== undefined && owner !== member.root)
        errors.push(
          refusal(
            "runtime_service_name_taken",
            member.root,
            0,
            service,
            `The members ${owner} and ${member.root} both generate the service ${service}.`,
            "Give each service a unique name: service names are app-wide in the runtime app.",
          ),
        );
      services.set(service, member.root);
    }
  }

  // Packages: one link per name, refused when two members resolve one name to two folders.
  const packages = new Map<string, { target: string; root: string }>();
  for (const member of members)
    for (const [name, target] of Object.entries(member.packages)) {
      const seen = packages.get(name);
      if (seen !== undefined && seen.target !== target)
        errors.push(
          refusal(
            "runtime_package_conflict",
            `${member.root}/package.json`,
            0,
            name,
            `${seen.root} and ${member.root} resolve ${name} to two installed copies.`,
            "Use one version of the package in both members (a catalog entry), then install again.",
          ),
        );
      else packages.set(name, { target, root: member.root });
    }
  if (!packages.has(ENGINE_PACKAGE))
    errors.push(
      refusal(
        "runtime_engine_package_missing",
        "package.json",
        0,
        ENGINE_PACKAGE,
        "No member resolves the engine package, so the runtime app could not load it.",
        "Install the services (pnpm install) so each one has its engine package, then run gen again.",
      ),
    );

  const files: GeneratedFile[] = [emitEncoreApp(""), packageJson(engineVersion), tsconfig()];
  const sources: Record<string, string> = {};
  for (const member of members)
    for (const [file, text] of member.files) {
      const path = copyPathOf(member, file);
      const content = CODE_FILE.test(file)
        ? rewrite(members, member, file, text, errors, folder)
        : text;
      files.push({ path, content });
      sources[path] = `${member.root}/${file}`;
    }

  const links: RuntimePackageLink[] = [...packages.entries()].map(([name, { target }]) => ({
    path: `node_modules/${name}`,
    target,
  }));
  return { files: files.toSorted(byPath), links: links.toSorted(byPath), sources, errors };
}
