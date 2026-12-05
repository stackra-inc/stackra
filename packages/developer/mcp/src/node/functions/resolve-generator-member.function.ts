/**
 * Stackra file contract:
 * Purpose: `resolveGeneratorMember(root, member)`, the service member a generator may write into: `services/<key>` of
 *          the repository at `root`, a real directory (never a symbolic link, and inside the repository once every
 *          link above it is resolved) that holds a `stackra.config.ts` calling `defineService` and a `package.json`.
 *          Anything else is refused: `member_unknown` (naming the services there are), `not_a_service`,
 *          `member_unreadable` (a `package.json` that is not JSON) or `path_escape`.
 * Boundary: reads only: the member folder's link status, its config's text and its `package.json`.
 * Runtime: node
 * Governing contract: ADR 0010 (services are independent members); ADR 0295 (`defineService`); STA-3294 question 7.
 */
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join, relative, sep } from "node:path";

import type { GeneratorMember } from "#node/types/generator-member.type";
import type { GeneratorRefusal } from "#node/types/generator-refusal.type";

/** The service folders under `services/`, by name, that hold a `stackra.config.ts`. */
function services(root: string): string[] {
  const folder = join(root, "services");
  if (!lstatSync(folder, { throwIfNoEntry: false })?.isDirectory()) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && existsSync(join(folder, entry.name, "stackra.config.ts")),
    )
    .map((entry) => entry.name)
    .toSorted();
}

/**
 * The member, or why it cannot be written into.
 *
 * @param root - the repository root.
 * @param member - the folder name (`example`) or `services/<name>`, already checked as kebab-case.
 * @example
 * resolveGeneratorMember("/repo", "example"); // { key: "example", root: "/repo/services/example", … }
 */
export function resolveGeneratorMember(
  root: string,
  member: string,
): GeneratorMember | { readonly refusal: GeneratorRefusal } {
  const key = member.replace(/^services\//, "");
  const folder = join(root, "services", key);
  const stats = lstatSync(folder, { throwIfNoEntry: false });
  if (stats?.isSymbolicLink() === true)
    return {
      refusal: {
        code: "path_escape",
        message: `services/${key} is a symbolic link; a generator never writes through a link.`,
        fix: "Name a member whose folder is a real directory of this repository.",
      },
    };
  if (stats === undefined || !stats.isDirectory()) {
    const known = services(root);
    return {
      refusal: {
        code: "member_unknown",
        message: `No service member services/${key} in this repository.`,
        fix:
          known.length > 0
            ? `Name one of: ${known.join(", ")}.`
            : "Create one with `stackra new service <name> --area app`.",
      },
    };
  }
  const real = realpathSync(folder);
  const realRoot = realpathSync(root);
  if (!real.startsWith(realRoot + sep))
    return {
      refusal: {
        code: "path_escape",
        message: `services/${key} resolves outside the repository (${real}).`,
        fix: "Name a member that lives inside this repository.",
      },
    };
  const config = join(real, "stackra.config.ts");
  const manifest = join(real, "package.json");
  if (
    !existsSync(manifest) ||
    !existsSync(config) ||
    !/\bdefineService\s*\(/.test(readFileSync(config, "utf8"))
  )
    return {
      refusal: {
        code: "not_a_service",
        message: `services/${key} has no package.json or no stackra.config.ts that calls defineService.`,
        fix: "The generators write into service members; create one with `stackra new service`.",
      },
    };
  const text = readFileSync(manifest, "utf8");
  let pkg: {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
    imports?: Record<string, unknown>;
  };
  try {
    pkg = JSON.parse(text) as typeof pkg;
  } catch (error) {
    return {
      refusal: {
        code: "member_unreadable",
        message: `services/${key}/package.json is not JSON: ${(error as Error).message}.`,
        fix: "Repair the member's package.json, then call again.",
      },
    };
  }
  const specs = Object.entries({ ...pkg.devDependencies, ...pkg.dependencies })
    .filter(([name]) => name.startsWith("@stackra/"))
    .map(([, spec]) => spec);
  return {
    key,
    root: real,
    path: relative(realRoot, real).split(sep).join("/"),
    dependencies: new Set([
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.devDependencies ?? {}),
    ]),
    aliases: new Set(Object.keys(pkg.imports ?? {})),
    manifest: text,
    stackraSpec: specs[0] ?? "catalog:stackra",
  };
}
