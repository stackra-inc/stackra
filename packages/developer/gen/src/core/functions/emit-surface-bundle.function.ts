/**
 * Stackra file contract:
 * Purpose: `emitSurfaceBundle`, the app bundle of a surface on a Stackra shell line (`stackra/console@0`), written by
 *          gen at the workspace root into `.stackra/surfaces/<surface>/`: `resources.ts` (the route constants of every
 *          resource the app's services record, as `emitResources` writes them for an app), `clients/<service>.ts` (the
 *          client of each service a resource page reads, as `emitClients` writes them) and `bundle-entry.ts`, whose
 *          default `register(shell)` registers the panel pages, the recorded resource trees, the resources' routes and
 *          navigation links, then gives the line each seed page (a landing site's `content` documents, by path),
 *          then calls each of the surface's packages' `./<surface>` entry (`./console`, `./landing`), the export
 *          Runway's product build checks too. A line that draws no resource pages (`resources: false`, the landing
 *          line) gets no resources, clients or panel imports, only its pages and packages.
 * Boundary: pure. Reuses `emitResources` and `emitClients` on an app IR built from the services' committed manifests
 *           (no app member exists: the console is not app code, ADR 0515), then moves their files under the surface
 *           folder and points the resources file at the clients beside it, so the bundle needs no `#stackra/*` import
 *           map of its own. A resource without `navigation` gets its routes and no link (the panel's contract); a
 *           link's label is the model's name in English and its group the module's until the console loads the
 *           catalogues (shortcut, see below). Refuses a duplicate resource key and any client error, writing nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0515 (decision 3); ADR 0436 (amendments of 2026-12-04, decision 3, and 2026-12-08);
 *                     ADR 0164 (decision 2); ADR 0307 (rule 5); ADR 0440 (decision 3: pages are documents); the
 *                     console line's `ShellRegistry` (templates/console) and the landing line's `LandingRegistry`
 *                     (templates/landing).
 */
import { CLIENTS_SPECIFIER } from "#core/constants/clients-specifier.constant";
import { emitClients } from "#core/functions/emit-clients.function";
import { emitResources } from "#core/functions/emit-resources.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { hostResourcesOf } from "#core/functions/host-resources-of.function";
import { importLines } from "#core/functions/import-lines.function";
import { plural } from "#core/functions/plural.function";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** A `snake_case` name as words with a capital first letter (`loyalty_accounts` → `Loyalty accounts`). */
const words = (name: string): string => {
  const text = name.replaceAll("_", " ");
  return `${text.slice(0, 1).toUpperCase()}${text.slice(1)}`;
};

/** A JSON object, or undefined. */
const objectOf = (value: unknown): Readonly<Record<string, unknown>> | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

/**
 * The bundle files of the surface `surface`, or the errors that refuse it.
 *
 * @param input.surface - the surface key (`console`).
 * @param input.product - the product key, named in the generated headers.
 * @param input.services - every service's committed manifest in the workspace, with its folder.
 * @param input.packages - the surface's `packages` from the root runway; each is loaded through its `./<surface>` entry.
 * @param input.resources - whether the line draws the services' resource pages: true (the default) for the console
 *                          line, false for the landing line.
 * @param input.pages - the seed pages the line is given, by site path (`/`, `/about`): a landing site's `content`.
 * @example
 * emitSurfaceBundle({ surface: "console", product: "acme", services, packages: [] }).files.map((f) => f.path);
 * // [".stackra/surfaces/console/bundle-entry.ts", ".stackra/surfaces/console/clients/notes.ts", ...]
 */
export function emitSurfaceBundle(input: {
  readonly surface: string;
  readonly product: string;
  readonly services: NonNullable<MemberIR["services"]>;
  readonly packages: readonly string[];
  readonly resources?: boolean | undefined;
  readonly pages?: readonly { readonly path: string; readonly document: unknown }[] | undefined;
}): { readonly files: readonly GeneratedFile[]; readonly errors: readonly GenError[] } {
  const folder = `.stackra/surfaces/${input.surface}`;
  // The app IR the existing emitters read: an app that hosts the panel and consumes every service.
  const base: MemberIR = {
    member: input.surface,
    package: `${input.product} ${input.surface}`,
    version: "0.0.0",
    layout: "app",
    modules: [],
    classes: [],
    shapes: [],
    enums: [],
    files: [],
    dependencies: [],
    errors: [],
    packages: ["@stackra/panel"],
    services: input.services,
  };
  // A line that draws no resource pages (the landing line) gets its pages and packages only.
  if (input.resources === false)
    return {
      files: [{ path: `${folder}/bundle-entry.ts`, content: entryFile(input, []) }],
      errors: [],
    };
  const host = hostResourcesOf(base);
  if (host.errors.length > 0) return { files: [], errors: host.errors };

  const resources = emitResources(base);
  // The services a bound page reads: the resources file imports each one's client.
  const consumed = [
    ...(resources?.content ?? "").matchAll(
      new RegExp(`from "${CLIENTS_SPECIFIER.replaceAll("/", "\\/")}([^"]+)"`, "g"),
    ),
  ].map((match) => match[1] as string);
  const clients = emitClients({
    ...base,
    clientImports: consumed.map((service) => ({ service, file: `${folder}/resources.ts` })),
  });
  if (clients.errors.length > 0) return { files: [], errors: clients.errors };

  const files: GeneratedFile[] = [];
  files.push({ path: `${folder}/bundle-entry.ts`, content: entryFile(input, host.resources) });
  for (const client of clients.files)
    files.push({
      path: client.path.replace(".stackra/gen/clients/", `${folder}/clients/`),
      content: client.content,
    });
  if (resources !== undefined)
    files.push({
      path: `${folder}/resources.ts`,
      // The client sits beside the resources file in the bundle; `#stackra/clients/*` is an app's own import map.
      content: resources.content.replaceAll(`"${CLIENTS_SPECIFIER}`, '"./clients/'),
    });
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  return { files: files.sort((a, b) => (a.path < b.path ? -1 : 1)), errors: [] };
}

/** The `bundle-entry.ts` text: imports, the trees, the navigation links and the `register(shell)` default export. */
function entryFile(
  input: Parameters<typeof emitSurfaceBundle>[0],
  resources: ReturnType<typeof hostResourcesOf>["resources"],
): string {
  const hasResources = resources.length > 0;
  const imports = new Map<string, Map<string, boolean>>([
    ["react-router", new Map([["RouteObject", true]])],
  ]);
  if (hasResources) {
    imports.set("@stackra/panel", new Map([["registerResources", false]]));
    imports.set("@stackra/panel/react", new Map([["registerPanelPages", false]]));
    imports.set("@stackra/navigation/react", new Map([["toResource", false]]));
    imports.set("./resources", new Map([["resourceList", false]]));
  }
  // One link per resource with a navigation entry (ADR 0164: absent for a resource reached only by links).
  const links = resources.flatMap(({ key, entry }) => {
    const navigation = objectOf(objectOf(entry["options"])?.["navigation"]);
    if (navigation === undefined) return [];
    const module = key.slice(0, key.indexOf("."));
    const model = key.slice(key.indexOf(".") + 1);
    const order = typeof navigation["order"] === "number" ? `, order: ${navigation["order"]}` : "";
    // shortcut: English words from the key until the console loads the catalogues; the group key waits for them too.
    return [
      `  ${JSON.stringify(key)}: { label: ${JSON.stringify(words(plural(model)))}, group: ${JSON.stringify(words(module))}${order} },`,
    ];
  });
  const packages = input.packages.map((name, index) => ({ name, local: `package${index}` }));
  const pages = input.pages ?? [];
  return [
    generatedHeader({
      from: `the ui.resources of the services' committed manifests and the ${input.surface} surface's packages`,
      purpose: `the ${input.surface} bundle of ${input.product}: what it registers into the Stackra ${input.surface} line.`,
      boundary:
        "the line imports this file and calls its default `register(shell)` once; it never holds app code (ADR 0515).",
      runtime: "isomorphic",
    }),
    ...importLines(imports),
    // The `./<surface>` entry, the export Runway's product build checks (`./console`, `./landing`).
    ...packages.map(({ name, local }) => `import * as ${local} from "${name}/${input.surface}";`),
    "",
    "/** One navigation link without its path, which is the resource's list path. */",
    "type NavLink = { readonly label: string; readonly group?: string; readonly order?: number };",
    "",
    "/** The parts of the line's `ShellRegistry` this bundle uses. */",
    "type Shell = {",
    "  readonly route: (...routes: RouteObject[]) => void;",
    "  readonly nav: (...entries: (NavLink & { readonly path: string })[]) => void;",
    ...(pages.length === 0
      ? []
      : [
          "  /** Gives the document drawn at a site path (the landing line). */",
          "  readonly page: (path: string, document: unknown) => void;",
        ]),
    "};",
    ...(packages.length === 0
      ? []
      : [
          "",
          `/** A surface package's \`./${input.surface}\` entry: a named \`register\` or the default export. */`,
          "type PackageEntry = {",
          "  readonly register?: (shell: Shell) => unknown;",
          "  readonly default?: (shell: Shell) => unknown;",
          "};",
          "",
          "/** The surface's packages, in runway order. */",
          `const packages = [${packages.map(({ local }) => local).join(", ")}] as unknown as readonly PackageEntry[];`,
        ]),
    ...(pages.length === 0
      ? []
      : [
          "",
          "/** The seed pages by site path, the documents of the surface's `content` folder. */",
          "const pages: readonly { readonly path: string; readonly document: unknown }[] = [",
          ...pages.map(
            ({ path, document }) =>
              `  { path: ${JSON.stringify(path)}, document: ${JSON.stringify(document)} },`,
          ),
          "];",
        ]),
    ...(hasResources
      ? [
          "",
          "/** The recorded resource trees by `<module>.<model>`, manifest JSON from `ui.resources`. */",
          "const resourceTrees = {",
          ...resources.map(
            ({ key, entry }) => `  ${JSON.stringify(key)}: ${JSON.stringify(entry)},`,
          ),
          // shortcut: the manifest holds JSON, not the typed builder nodes, as in the app route table (emitRoutes).
          "} as unknown as Parameters<typeof registerResources>[0];",
          "",
          "/** The navigation link of each resource that declares one. */",
          "const navigation: Record<string, NavLink> = {",
          ...links,
          "};",
        ]
      : []),
    "",
    "/** Registers the surface's resources, pages and packages into the shell. */",
    "export default async function register(shell: Shell): Promise<void> {",
    ...(hasResources
      ? [
          "  registerPanelPages();",
          "  registerResources(resourceTrees);",
          "  shell.route(...resourceList.flatMap(toResource));",
          "  // A link only for a resource with a navigation entry and a bound list page.",
          "  shell.nav(",
          "    ...resourceList.flatMap((entry) => {",
          "      const link = navigation[entry.key];",
          "      return link === undefined || entry.list === undefined ? [] : [{ ...link, path: entry.base }];",
          "    }),",
          "  );",
        ]
      : []),
    ...(pages.length === 0
      ? []
      : ["  for (const { path, document } of pages) shell.page(path, document);"]),
    ...(packages.length === 0
      ? []
      : ["  for (const entry of packages) await (entry.register ?? entry.default)?.(shell);"]),
    ...(hasResources || packages.length > 0 || pages.length > 0 ? [] : ["  void shell;"]),
    "}",
    "",
  ].join("\n");
}
