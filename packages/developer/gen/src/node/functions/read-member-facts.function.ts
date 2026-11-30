/**
 * Stackra file contract:
 * Purpose: `readMemberFacts`, the facts discovery needs before it reads a class: the member key from the folder name,
 *          the package name, version and dependencies (and the runtime ones alone, STA-1309) from package.json, the layout from the `define*` call of
 *          `stackra.config.ts` (or the folder the member sits in), an app's `area` and `targets`, and a service's
 *          `encore.endpoints` (STA-2934).
 * Boundary: reads two files; never runs `stackra.config.ts`. The `define*` call holds static data, so its call name and
 *           the enum cases of its top-level `area` and `targets` come from `defineCall`, the one reader of that call
 *           (`readAppDefinition` reads the rest). An argument that is not static data yields no `area` or `targets`.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 20, 2026-10-23 item 14: the member key is the folder name); ADR 0295
 *                     (decision 1: one static `define*` call).
 */
import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve, sep } from "node:path";

import { ApiArea, EncoreEndpointMode, Target } from "@stackra/contracts";

import { defineCall } from "#core/functions/define-call.function";
import { parseJsonc } from "#core/functions/parse-jsonc.function";
import { folderKey } from "#core/functions/folder-key.function";
import type { MemberIR } from "#core/types/member-ir.type";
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
  const layout: MemberIR["layout"] =
    (call === undefined ? undefined : LAYOUTS[call.name]) ??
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
  const encore = argument["encore"];
  const endpoints =
    typeof encore === "object" && encore !== null && !Array.isArray(encore)
      ? (encore as Record<string, unknown>)["endpoints"]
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
