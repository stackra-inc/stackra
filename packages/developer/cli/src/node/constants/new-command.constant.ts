/**
 * Stackra file contract:
 * Purpose: `NEW_COMMAND`, `stackra new <package|service|seed-pack> <name> [--category <c>] [--area <a>]
 *          [--description <text>] [--summary <text>] [--scope <product|@npm-scope>] [--over]`: writes a new member in
 *          the programming model v3 shape, with the `stackra` field and turbo tags of ADR 0453 decision 11
 *          (`packages/<category>/<name>`, `services/<name>`) or a product seed pack
 *          (`seed-packs/<name>`) at the workspace root, then names the next steps. The package name comes from
 *          `memberNaming` (`--scope`, else the app's own `stackra.scope` from the root `package.json`, which
 *          `stackra create` writes, or the root package's own non-first-party scope, else the root runway's
 *          `product.key`); a service pins the workspace's reference `encore.dev` (`encoreReferenceVersion`, else
 *          `ENCORE_VERSION`). `--over` regenerates over an existing
 *          member: it writes only the files that are missing and prints a line diff for each authored file that
 *          differs from the template, never writing it. `--dry-run` writes nothing for every kind: it lists the files
 *          it would write (STA-2616). A package's category folder is created when the category is one of
 *          `CATEGORY_NAMES` (an app made by `stackra create` starts with no `packages/`, STA-1954); another name needs
 *          its folder to exist. It refuses a folder that exists (without `--over`), a name or scope that is not
 *          kebab-case, a category that is neither, and an area that is not an `ApiArea`.
 * Boundary: writes only inside the one member folder; never installs, formats or runs gen (the next steps say to).
 *           `--over` never touches `CHANGELOG.md` or an existing `runway.yaml` (its ports and sizes are authored), and
 *           writes nothing under `src/`, so `src/modules/`, an authored root module and its tests are never touched. A
 *           service written into an existing workspace also adds the `catalog:` entries it names that the workspace's
 *           catalogs lack to its `pnpm-workspace.yaml` (`ensureWorkspaceCatalogs`, STA-3472), and says so under
 *           "Changed:". A package gets the workspace LICENSE when it has none yet. The template kinds (`ui-package`,
 *           `tooling`, `app:console`, `app:mobile`, `app:desktop`, `app:docs`) render through `scaffold` from the workspace's
 *           `tools/scaffold/templates`, else the copy `@stackra/cli` ships (was `tools/scripts/scaffold.mjs`, `pnpm new`): `--description` and `--summary` required,
 *           `--keywords`, `--title`, `--port` (a TCP port from 1 to 65535, else a usage error: F-20 of the 0.34.0 CLI
 *           test matrix), `--scope`, `--repo <path>`, `--targets` (an app's build targets: `web,pwa,desktop` for
 *           `app:console` and `app:desktop`, ADR 0249; on any other kind a usage error, STA-3664) and `--dry-run`, then
 *           oxfmt formats the
 *           member; a dependency no catalog of the workspace holds is named, with the step to add it. An app takes the
 *           product's name, and the kind's glob (`apps/*`) joins `pnpm-workspace.yaml` when no glob there covers the
 *           member, which `--dry-run` reports without writing (a created app lists no `apps/*`, STA-3470); the notes
 *           name what the developer still decides (a console surface already on, a mobile or desktop app id). A
 *           package given `--entries` or `--data` (optional react/native entries, database folders) renders the same
 *           way. A `ui-package` is a product UI package (STA-3669): `--entries console,landing,native` (all three by
 *           default) picks the `./<surface>` entries the shell lines load, and `--category` defaults to `experience`. The feature kinds (`module`, `model`, `migration`, `action`, `query`) add a piece of a feature inside a
 *           service through `scaffoldFeature` (`--member`, `--module`, `--model`, `--fields`, `--prefix`, `--global`,
 *           `--table`, `--collection`, `--dry-run`): new files only, plus the Permissions class, model and
 *           package.json they extend. `--collection` makes an action of a verb other than create, update or delete
 *           act on the collection, not one row (STA-3474).
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3 and consequences: `new` moves in from `tools/scripts`); ADR 0294 (rule
 *                     R12); ADR 0295; ADR 0082 (API areas); config-model section 6 (seed packs); ADR 0349 (decision 2: product package
 *                     names); STA-1210 (`--scope`, `--over`); STA-2855 (the feature kinds; ADR 0294, 0305, 0159);
 *                     ADR 0515 (a created app is a product repository); STA-3470 (`new app:*` in a created app);
 *                     STA-3462 (`--port` checked as a TCP port); ADR 0249 and STA-3664 (`--targets`); ADR 0436
 *                     (decision 2) and STA-3669 (`ui-package`).
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

import { ApiArea, Enum } from "@stackra/contracts";
import { CATEGORY_NAMES, encoreReferenceVersion } from "@stackra/repo-checks/node";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { appLicence } from "#node/functions/app-licence.function";
import { lineDiff } from "#node/functions/line-diff.function";
import { memberNaming } from "#node/functions/member-naming.function";
import { packageTemplate } from "#node/functions/package-template.function";
import { seedPackTemplate } from "#node/functions/seed-pack-template.function";
import { FEATURE_KINDS } from "#node/feature-scaffold/constants/feature-kinds.constant";
import { scaffoldFeature } from "#node/feature-scaffold/functions/scaffold-feature.function";
import { cliVersion } from "#node/functions/cli-version.function";
import { ensureWorkspaceCatalogs } from "#node/functions/ensure-workspace-catalogs.function";
import { serviceTemplate } from "#node/functions/service-template.function";
import { sorted } from "#node/functions/sorted.function";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import { workspaceTemplate } from "#node/functions/workspace-template.function";
import { SCAFFOLD_KINDS } from "#node/scaffold/constants/scaffold-kinds.constant";
import { parseTargets } from "#node/scaffold/functions/parse-targets.function";
import { scaffold } from "#node/scaffold/functions/scaffold.function";
import type { CliCommand } from "#node/types/cli-command.type";
import type { TemplateFile } from "#node/types/template-file.type";

/** A kebab-case name. */
const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** The kinds `stackra new` makes from its own templates. */
const KINDS = ["package", "service", "seed-pack"];

/** The kinds rendered from `tools/scaffold/templates` (package and service come from the CLI's own templates). */
const TEMPLATE_KINDS = Object.keys(SCAFFOLD_KINDS).filter((kind) => !KINDS.includes(kind));

/** The string value of an option, or undefined. */
const text = (value: string | boolean | undefined): string | undefined =>
  typeof value === "string" ? value : undefined;

/** Files `--over` never writes or diffs: release history and the member's authored runtime needs (ports, sizes). */
const KEEP_OVER = new Set(["CHANGELOG.md", "runway.yaml"]);

/**
 * The files a run would write, relative to `root`, sorted: the template's missing files (none under `src/` with
 * `--over`), a package's LICENSE, and for a service in a folder with no workspace that workspace's missing files.
 */
function dryRunPaths(
  root: string,
  folder: string,
  files: readonly TemplateFile[],
  over: boolean,
  freshWorkspace: boolean,
  kind: string,
): string[] {
  const paths = files
    .filter((file) => !(over && file.path.startsWith("src/")))
    .map((file) => join(folder, file.path));
  if (kind === "package" && existsSync(join(root, "LICENSE"))) paths.push(join(folder, "LICENSE"));
  if (freshWorkspace)
    for (const file of workspaceTemplate({ cliVersion: cliVersion(), dependencies: {} }))
      paths.push(join(root, file.path));
  return sorted([...new Set(paths)])
    .filter((path) => !existsSync(path))
    .map((path) => relative(root, path));
}

/** The `stackra new` command. */
export const NEW_COMMAND: CliCommand = {
  name: "new",
  summary:
    "Create a package, UI package, service, seed pack, tooling preset or app in the v3 shape (or regenerate one with --over), or add a module, model, migration, action or query to a service",
  usage:
    "stackra new <package|ui-package|service|seed-pack|tooling|app:console|app:mobile|app:desktop|app:docs> <name> [--category <c>] [--area <a>] [--description <text>] [--summary <text>] [--scope <product|@npm-scope>] [--over] [--keywords a,b] [--title <t>] [--port <n>] [--targets web,pwa,desktop] [--repo <path>] [--dry-run] [--entries react,native|none] [--data]  (a service takes --area, --summary, --repo and --data; a ui-package takes --entries console,landing,native, all three by default, and --category experience by default)\n       stackra new <module|model|migration|action|query> <name> [--module <key>] [--model <name>] [--fields name:type[?],...] [--prefix <abc>] [--global] [--table <t>] [--collection] [--member <path>] [--dry-run]  (inside a service: module <key>, model <name>, migration <add-...> --fields, action <verb>-<model> [--collection], query <verb>-<model>; a field type is string, text, int, bool, timestamp, uuid, json or enum(<a>|<b>))",
  options: {
    category: { type: "string" },
    area: { type: "string" },
    description: { type: "string" },
    summary: { type: "string" },
    scope: { type: "string" },
    over: { type: "boolean" },
    keywords: { type: "string" },
    title: { type: "string" },
    port: { type: "string" },
    targets: { type: "string" },
    repo: { type: "string" },
    "dry-run": { type: "boolean" },
    entries: { type: "string" },
    data: { type: "boolean" },
    member: { type: "string" },
    module: { type: "string" },
    model: { type: "string" },
    fields: { type: "string" },
    prefix: { type: "string" },
    global: { type: "boolean" },
    table: { type: "string" },
    collection: { type: "boolean" },
  },
  positionals: true,
  async run({ cwd, positionals, values, io }) {
    const [kind, name, ...extra] = positionals;
    // `--targets` is an app's (ADR 0249): checked first, as a usage error (exit 2), so a kind without targets or an
    // unknown target is refused before anything renders (STA-3664).
    const targets = text(values["targets"]);
    if (targets !== undefined)
      try {
        parseTargets(kind ?? "", targets);
      } catch (error) {
        throw new CliUsageError(error instanceof Error ? error.message : String(error));
      }
    if (kind !== undefined && FEATURE_KINDS.includes(kind)) {
      if (name === undefined || extra.length > 0)
        throw new CliUsageError(`name the ${kind}: stackra new ${kind} <name>`);
      const dryRun = values["dry-run"] === true;
      const made = scaffoldFeature({
        kind,
        name,
        cwd,
        member: text(values["member"]),
        module: text(values["module"]),
        model: text(values["model"]),
        fields: text(values["fields"]),
        prefix: text(values["prefix"]),
        global: values["global"] === true,
        table: text(values["table"]),
        collection: values["collection"] === true,
        dryRun,
      });
      const where = relative(workspaceRoot(made.member), made.member) || ".";
      io.out(`${dryRun ? "Would create" : "Created"} in ${where}:\n`);
      for (const file of made.created) io.out(`  ${file}\n`);
      if (made.changed.length > 0) io.out(`${dryRun ? "Would change" : "Changed"}:\n`);
      for (const change of made.changed) io.out(`  ${change}\n`);
      for (const note of made.notes) io.out(`Note: ${note}\n`);
      if (!dryRun)
        io.out(
          `next, in ${where}: \`${made.dependencies.length > 0 ? "pnpm install && " : ""}stackra gen && stackra test\`\n`,
        );
      return 0;
    }
    const templated =
      kind === "package" && (values["entries"] !== undefined || values["data"] === true);
    if (kind !== undefined && (TEMPLATE_KINDS.includes(kind) || templated)) {
      if (name === undefined || extra.length > 0)
        throw new CliUsageError("name the member: stackra new <kind> <name>");
      const repo = text(values["repo"]);
      const port = text(values["port"]);
      // A TCP port, checked here as a usage error (exit 2) before anything renders: `Number("abc")` would otherwise
      // render NaN into the app's template (F-20 of the 0.34.0 CLI test matrix). Digits only, so `80.5` and `1e3`
      // are refused too, and the range is the TCP one.
      if (
        port !== undefined &&
        (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65_535)
      )
        throw new CliUsageError(`--port takes a TCP port from 1 to 65535, got ${port}`);
      const scope = text(values["scope"]);
      if (scope !== undefined && !KEBAB.test(scope.replace(/^@/, "")))
        throw new CliUsageError("--scope takes a product key (velora) or an npm scope (@acme)");
      const dryRun = values["dry-run"] === true;
      try {
        const made = scaffold({
          kind,
          name,
          home: workspaceRoot(cwd),
          root: repo === undefined ? undefined : resolve(cwd, repo),
          category: text(values["category"]),
          entries: text(values["entries"]),
          data: values["data"] === true,
          description: text(values["description"]),
          summary: text(values["summary"]),
          keywords: text(values["keywords"]),
          title: text(values["title"]),
          port: port === undefined ? undefined : Number(port),
          scope,
          targets,
          dryRun,
        });
        io.out(`${dryRun ? "Would create" : "Created"} ${made.rel}:\n`);
        for (const file of made.files) io.out(`  ${file}\n`);
        if (made.workspace !== undefined)
          io.out(
            `${dryRun ? "Would add" : "Added"} ${made.workspace} to the packages of pnpm-workspace.yaml\n`,
          );
        for (const note of made.notes) io.out(`Note: ${note}\n`);
        if (made.missing.length > 0)
          io.out(
            `\nNo catalog in pnpm-workspace.yaml holds ${made.missing.join(", ")}; add each to a catalog before installing (catalogMode: strict)\n`,
          );
        if (!dryRun) io.out("\nNext: pnpm install, then pnpm verify\n");
        return 0;
      } catch (error) {
        io.err(`${error instanceof Error ? error.message : String(error)}\n`);
        return 1;
      }
    }
    if (kind === undefined || !KINDS.includes(kind))
      throw new CliUsageError(
        `name the kind: ${[...KINDS, ...TEMPLATE_KINDS, ...FEATURE_KINDS].join(", ")}`,
      );
    if (name === undefined || !KEBAB.test(name))
      throw new CliUsageError("name it in kebab-case, such as loyalty-kit");
    if (extra.length > 0) throw new CliUsageError(`unexpected argument: ${extra[0]}`);
    const scope = typeof values["scope"] === "string" ? values["scope"] : undefined;
    if (scope !== undefined && !KEBAB.test(scope.replace(/^@/, "")))
      throw new CliUsageError("--scope takes a product key (velora) or an npm scope (@acme)");
    const over = values["over"] === true;
    const repo = text(values["repo"]);
    const root = repo === undefined ? workspaceRoot(cwd) : resolve(cwd, repo);
    // A service into a folder with no workspace gets a minimal one, so its `@stackra/*` versions resolve.
    const freshWorkspace = kind === "service" && !existsSync(join(root, "pnpm-workspace.yaml"));
    const pascal = name.replaceAll(/(^|-)([a-z0-9])/g, (_match, _dash: string, letter: string) =>
      letter.toUpperCase(),
    );
    const description =
      typeof values["description"] === "string" && values["description"].trim() !== ""
        ? values["description"].trim()
        : `@stackra ${kind} ${name}.`;
    // `stackra.summary` (ADR 0453 decision 11, amendment of 2026-10-27): when an agent reaches for the member.
    const summary =
      typeof values["summary"] === "string" && values["summary"].trim() !== ""
        ? { summary: values["summary"].trim() }
        : {};

    let folder: string;
    let files: readonly TemplateFile[];
    if (kind === "package") {
      const category = values["category"];
      if (typeof category !== "string" || !KEBAB.test(category) || category === "tooling")
        throw new CliUsageError(
          "a package needs --category <folder under packages/>, such as data",
        );
      const categoryFolder = join(root, "packages", category);
      // A standard category's folder is made with the member; another name must already be a folder.
      if (
        !CATEGORY_NAMES.includes(category) &&
        (!existsSync(categoryFolder) || !statSync(categoryFolder).isDirectory())
      )
        throw new CliUsageError(
          `packages/${category} does not exist; pick an existing category folder or one of ${CATEGORY_NAMES.join(", ")}`,
        );
      folder = join(categoryFolder, name);
      // A product package states the app's licence (`stackra create --license`); the LICENSE copied below exists
      // only when the app has one, so an UNLICENSED app's package is UNLICENSED with none (R3, 0.34.0 test matrix).
      const license = appLicence(root);
      files = packageTemplate({
        name,
        pascal,
        description,
        category,
        ...summary,
        ...memberNaming(root, "package", name, scope),
        ...(license !== undefined && { license }),
      });
    } else if (kind === "service") {
      const areas = Enum.values(ApiArea).map(String);
      const area = values["area"];
      if (typeof area !== "string" || !areas.includes(area))
        throw new CliUsageError(`a service needs --area ${areas.join("|")}`);
      folder = join(root, "services", name);
      // The `encore.dev` the workspace's services pin (root package.json `stackra.engine`, else the deprecated
      // `stackra.encore`, else the default catalog).
      const read = (file: string) =>
        existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8") : undefined;
      const encoreVersion = encoreReferenceVersion(
        read("package.json"),
        read("pnpm-workspace.yaml"),
      );
      files = serviceTemplate({
        name,
        pascal,
        description,
        area: area.charAt(0).toUpperCase() + area.slice(1),
        data: values["data"] === true,
        ...(encoreVersion !== undefined && { encoreVersion }),
        ...summary,
        ...memberNaming(root, "service", name, scope),
        ...(freshWorkspace && { stackraVersion: "catalog:stackra" }),
      });
    } else {
      folder = join(root, "seed-packs", name);
      files = seedPackTemplate({ name, pascal, description });
    }

    const where = relative(root, folder);
    if (existsSync(folder) && !over)
      throw new CliUsageError(`${where} already exists; pass --over to regenerate over it`);
    if (values["dry-run"] === true) {
      io.out(`Would ${over ? "write" : "create"} ${where}:\n`);
      for (const path of dryRunPaths(root, folder, files, over, freshWorkspace, kind))
        io.out(`  ${path}\n`);
      return 0;
    }
    if (freshWorkspace) {
      const manifest = JSON.parse(
        files.find((file) => file.path === "package.json")?.content ?? "{}",
      ) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      for (const file of workspaceTemplate({
        cliVersion: cliVersion(),
        dependencies: { ...manifest.dependencies, ...manifest.devDependencies },
      })) {
        const target = join(root, file.path);
        if (existsSync(target)) continue;
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, file.content);
        io.out(`wrote ${file.path}\n`);
      }
    }
    for (const file of files) {
      // `src/` is written on create only: `--over` neither writes nor diffs it.
      if (over && file.path.startsWith("src/")) continue;
      const target = join(folder, file.path);
      if (existsSync(target)) {
        if (KEEP_OVER.has(file.path)) continue;
        const diff = lineDiff(readFileSync(target, "utf8"), file.content);
        if (diff !== "")
          io.out(`--- ${where}/${file.path} (authored, kept)\n+++ template\n${diff}`);
        continue;
      }
      if (over && file.path === "CHANGELOG.md") continue;
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, file.content);
      if (over) io.out(`wrote ${where}/${file.path}\n`);
    }
    if (
      kind === "package" &&
      existsSync(join(root, "LICENSE")) &&
      !existsSync(join(folder, "LICENSE"))
    )
      copyFileSync(join(root, "LICENSE"), join(folder, "LICENSE"));

    io.out(
      kind === "seed-pack"
        ? `${over ? "regenerated" : "created"} ${where}\nnext: add records under profiles/, then \`stackra seed-pack ${name} --check\`\n`
        : kind === "service"
          ? `${over ? "regenerated" : "created"} ${where}\nnext, in ${where}: \`pnpm install && stackra gen && stackra test\`\n`
          : `${over ? "regenerated" : "created"} ${where}\nnext: \`pnpm install\`, then \`stackra gen\` in ${where}\n`,
    );
    // A service in an existing workspace: the `catalog:` entries it names that the workspace's catalogs lack go into
    // pnpm-workspace.yaml, so the `pnpm install` above resolves them (R2 of the 0.34.0 CLI test matrix, STA-3472).
    if (kind === "service" && !freshWorkspace) {
      const service = JSON.parse(
        files.find((file) => file.path === "package.json")?.content ?? "{}",
      ) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
      const catalogs = ensureWorkspaceCatalogs({
        root,
        dependencies: { ...service.dependencies, ...service.devDependencies },
      });
      if (catalogs.added.length > 0)
        io.out(`Changed:\n  pnpm-workspace.yaml (added ${catalogs.added.join(", ")})\n`);
      if (catalogs.unknown.length > 0)
        io.out(
          `No catalog in pnpm-workspace.yaml holds ${catalogs.unknown.join(", ")}; add each to a catalog before installing (catalogMode: strict)\n`,
        );
    }
    return 0;
  },
};
