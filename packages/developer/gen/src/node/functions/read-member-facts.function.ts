/**
 * Stackra file contract:
 * Purpose: `readMemberFacts`, the facts discovery needs before it reads a class: the member key from the folder name,
 *          the package name, version and dependencies (and the runtime ones alone, STA-1309) from package.json, the layout from the `define*` call of
 *          `stackra.config.ts` (or the folder the member sits in: a deployed integration under
 *          `packages/integrations/<platform>` is an app, STA-2936), and an app's `area` and `targets`.
 * Boundary: reads two files; never runs `stackra.config.ts`. The `define*` call holds static data, so its call name and
 *           the enum cases of its top-level `area` and `targets` come from `defineCall`, the one reader of that call
 *           (`readAppDefinition` reads the rest). An argument that is not static data yields no `area` or `targets`.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 20, 2026-10-23 item 14: the member key is the folder name); ADR 0295
 *                     (decision 1: one static `define*` call); STA-2936 (deployed integrations).
 */
import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve, sep } from "node:path";

import { ApiArea, Target } from "@stackra/contracts";

import { defineCall } from "#core/functions/define-call.function";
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
