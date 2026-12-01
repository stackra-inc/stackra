/**
 * Stackra file contract:
 * Purpose: `readMemberFacts`, the facts discovery needs before it reads a class: the member key from the folder name,
 *          the package name, version and dependencies (and the runtime ones alone, STA-1309) from package.json, the layout from the `define*` call of
 *          `stackra.config.ts` (or the folder the member sits in: a deployed integration under
 *          `packages/integrations/<platform>` is an app, STA-2936), an app's `area` and `targets`, a service's
 *          `encore.endpoints` (STA-2934), and its adopted Encore names (the rest of `encore`, STA-2933), or the source
 *          text of an `encore` value that is not an inline object (`encoreNotInline`), or why a service's `define*`
 *          call cannot be read as static data at all (`serviceDefinitionNotStatic`): both refused by
 *          `encoreResourcesOf`, never dropped.
 * Boundary: reads two files; never runs `stackra.config.ts`. The `define*` call holds static data, so its call name and
 *           the enum cases of its top-level `area` and `targets` come from `defineCall`, the one reader of that call
 *           (`readAppDefinition` reads the rest). An argument that is not static data yields no `area` or `targets`.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 20, 2026-10-23 item 14: the member key is the folder name); ADR 0295
 *                     (decision 1: one static `define*` call); STA-2936 (deployed integrations).
 */
import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve, sep } from "node:path";

import { ApiArea, EncoreEndpointMode, Target } from "@stackra/contracts";

import { defineCall } from "#core/functions/define-call.function";
import { parseJsonc } from "#core/functions/parse-jsonc.function";
import { folderKey } from "#core/functions/folder-key.function";
import type { MemberIR } from "#core/types/member-ir.type";
import type { StaticReference } from "#core/types/static-reference.type";
import type { MemberFacts } from "#node/types/member-facts.type";

/** The layout each `define*` call declares. */
const LAYOUTS: Readonly<Record<string, MemberIR["layout"]>> = {
  defineApp: "app",
  definePackage: "package",
  defineService: "service",
  defineWorker: "worker",
};

/** The code of an `Enum.of` case name, or the name itself when it is a code already. */
function codeOf(enumeration: Readonly<Record<string, unknown>>, name: string): string {
  const code = enumeration[name];
  return typeof code === "string" ? code : name;
}

/** Whether a tsconfig's JSONC text maps exactly `"~encore/*": ["./encore.gen/*"]` in `compilerOptions.paths`. */
function mapsEncoreGen(text: string): boolean {
  let config: unknown;
  try {
    config = parseJsonc(text);
  } catch {
    return false;
  }
  const paths = (config as { compilerOptions?: { paths?: Record<string, unknown> } } | null)
    ?.compilerOptions?.paths;
  const target = typeof paths === "object" && paths !== null ? paths["~encore/*"] : undefined;
  return Array.isArray(target) && target.length === 1 && target[0] === "./encore.gen/*";
}

/**
 * Why an `encore` value inside an inline object is not a literal: a name written as a reference (`database: shopDb`)
 * reads back as the reference's own text, which gen would adopt in place of the value the config means. The whole
 * `encore` written as a reference is `encoreNotInline` instead. The typed-endpoint section (`encore.endpoints`,
 * STA-2934) names no resource and takes enum cases (`EncoreEndpointMode.Typed`); `checkEncoreEndpoints` checks it.
 */
function encoreReferenceOf(references: readonly StaticReference[]): string | undefined {
  const found = references.find(
    (row) => row.path[0] === "encore" && row.path.length > 1 && row.path[1] !== "endpoints",
  );
  return found === undefined
    ? undefined
    : `\`${found.path.join(".")}\` is the reference \`${found.source}\`, not a quoted name`;
}

/**
 * The facts of the member at `root`.
 *
 * @param root - the member root (the folder holding package.json).
 * @throws Error when package.json is missing or has no name.
 * @example
 * readMemberFacts("/repo/packages/commerce/loyalty-kit").member; // "loyalty_kit"
 */
export function readMemberFacts(root: string): MemberFacts {
  const absolute = resolve(root);
  const manifestPath = join(absolute, "package.json");
  if (!existsSync(manifestPath)) throw new Error(`no package.json at ${absolute}`);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    name?: unknown;
    version?: unknown;
    dependencies?: Record<string, unknown>;
    devDependencies?: Record<string, unknown>;
  };
  if (typeof manifest.name !== "string") throw new Error(`${manifestPath} has no name`);

  const configPath = join(absolute, "stackra.config.ts");
  const call = existsSync(configPath) ? defineCall(readFileSync(configPath, "utf8")) : undefined;
  const argument =
    typeof call?.argument === "object" && call.argument !== null && !Array.isArray(call.argument)
      ? (call.argument as Record<string, unknown>)
      : {};
  const segments = absolute.split(sep);
  // A deployed platform integration (`packages/integrations/<platform>`) is an app by the tier test, grouped under
  // packages by the owner's exception (STA-2936), so with no `define*` call it is read as one, never as a library.
  const integration = segments.at(-3) === "packages" && segments.at(-2) === "integrations";
  const layout: MemberIR["layout"] =
    (call === undefined ? undefined : LAYOUTS[call.name]) ??
    (integration ? "app" : undefined) ??
    (segments.includes("services")
      ? "service"
      : segments.includes("apps")
        ? "app"
        : segments.includes("workers")
          ? "worker"
          : "package");

  // `staticLiteral` keeps a reference as its source text: `ApiArea.App`, `Target.Ios`.
  const area =
    typeof argument["area"] === "string"
      ? /^ApiArea\.(\w+)$/.exec(argument["area"])?.[1]
      : undefined;
  const targets = Array.isArray(argument["targets"])
    ? argument["targets"].flatMap((target) => {
        const name = typeof target === "string" ? /^Target\.(\w+)$/.exec(target)?.[1] : undefined;
        return name === undefined ? [] : [codeOf(Target, name)];
      })
    : undefined;

  // `encore.endpoints`: the mode's case code (`EncoreEndpointMode.Typed` is `typed`), else as written for the check.
  const encoreArgument = argument["encore"];
  const endpoints =
    typeof encoreArgument === "object" && encoreArgument !== null && !Array.isArray(encoreArgument)
      ? (encoreArgument as Record<string, unknown>)["endpoints"]
      : undefined;
  let encoreEndpoints: MemberFacts["encoreEndpoints"];
  if (typeof endpoints === "object" && endpoints !== null && !Array.isArray(endpoints)) {
    const section = endpoints as Record<string, unknown>;
    const written = typeof section["mode"] === "string" ? section["mode"] : "";
    const name = /^EncoreEndpointMode\.(\w+)$/.exec(written)?.[1];
    // Encore's bundler resolves `~encore/*` only through this tsconfig's own paths; parsed as JSONC, never run, so a
    // commented-out entry does not count.
    const tsconfigPath = join(absolute, "tsconfig.json");
    const mapped = existsSync(tsconfigPath) && mapsEncoreGen(readFileSync(tsconfigPath, "utf8"));
    encoreEndpoints = {
      mode: name === undefined ? written : codeOf(EncoreEndpointMode, name),
      ...(section["actor"] === undefined ? {} : { actor: section["actor"] }),
      ...(mapped ? { encorePath: true as const } : {}),
    };
  } else if (endpoints !== undefined) encoreEndpoints = { mode: String(endpoints) };

  // A service whose `defineService` argument gen cannot read as static data (a shorthand `{ encore }`, a spread, a call,
  // a reference such as `defineService(CONFIG)`, or no `export default defineService(` call it can find) may hold
  // adopted Encore names it cannot see: carried as the reason so `encoreResourcesOf` refuses it. Reading it as `{}`
  // would derive fresh names and, on a first conversion, provision empty resources (STA-2933).
  const serviceDefinitionNotStatic =
    layout !== "service" || !existsSync(configPath)
      ? undefined
      : call === undefined
        ? "no `export default defineService({ ... })` call was found"
        : call.argument instanceof Error
          ? call.argument.message
          : typeof call.argument !== "object" ||
              call.argument === null ||
              Array.isArray(call.argument)
            ? `it is \`${typeof call.argument === "string" ? call.argument : JSON.stringify(call.argument)}\`, not an inline object`
            : encoreReferenceOf(call.references);

  // A service's adopted Encore names are static data; `encoreResourcesOf` checks each one (STA-2933). A value that is
  // not an inline object (`staticLiteral` keeps a reference such as `NAMES` as its source text) is carried as text so
  // it is refused, never dropped: dropping it would derive fresh names and provision empty resources.
  const rawEncore = layout === "service" ? argument["encore"] : undefined;
  const inline = typeof rawEncore === "object" && rawEncore !== null && !Array.isArray(rawEncore);
  // `encore.endpoints` is the typed-endpoint section, read above as `encoreEndpoints` (STA-2934); the rest are the
  // adopted names. A service that writes only the section adopts no name.
  const { endpoints: endpointsSection, ...names } = inline
    ? (rawEncore as Record<string, unknown>)
    : {};
  const encore =
    inline && (endpointsSection === undefined || Object.keys(names).length > 0)
      ? (names as MemberIR["encore"])
      : undefined;
  const encoreNotInline =
    rawEncore === undefined || inline
      ? undefined
      : typeof rawEncore === "string"
        ? rawEncore
        : JSON.stringify(rawEncore);

  const specifier = Object.entries({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  }).find(([name]) => name.startsWith("@stackra/"))?.[1];
  const stackraSpecifier = typeof specifier === "string" ? specifier : undefined;

  return {
    root: absolute,
    member: folderKey(basename(absolute)),
    package: manifest.name,
    version: typeof manifest.version === "string" ? manifest.version : "0.0.0",
    layout,
    ...(layout === "app" ? { kind: "app" as const } : {}),
    ...(area !== undefined ? { area: codeOf(ApiArea, area) } : {}),
    ...(targets !== undefined ? { targets } : {}),
    ...(encoreEndpoints !== undefined ? { encoreEndpoints } : {}),
    ...(encore !== undefined ? { encore } : {}),
    ...(encoreNotInline !== undefined ? { encoreNotInline } : {}),
    ...(serviceDefinitionNotStatic !== undefined ? { serviceDefinitionNotStatic } : {}),
    dependencies: [
      ...Object.keys(manifest.dependencies ?? {}),
      ...Object.keys(manifest.devDependencies ?? {}),
    ],
    ...(stackraSpecifier !== undefined ? { stackraSpecifier } : {}),
    ...(manifest.dependencies !== undefined && Object.keys(manifest.dependencies).length > 0
      ? { runtimeDependencies: Object.keys(manifest.dependencies) }
      : {}),
  };
}
