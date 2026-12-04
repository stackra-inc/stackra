/**
 * Stackra file contract:
 * Purpose: `findAppCli(cwd)`, the `@stackra/cli` the app around `cwd` installed for itself. The app's root is the
 *          nearest folder at or above `cwd` that holds `pnpm-workspace.yaml` or a `package.json` that pins
 *          `@stackra/cli`; the copy is the first `node_modules/@stackra/cli/package.json` from `cwd` up to that root (a
 *          member's own link first, then the root's), with the file its `stackra` bin names and its version. An app
 *          that pins the CLI but has no copy is `missing`; a copy whose bin leaves its package folder is `refused`.
 * Boundary: reads `package.json` files and real paths only; never runs or imports the copy it finds. It never looks
 *           above the app's root, so a stray `node_modules/@stackra/cli` in a home or parent folder never takes over;
 *           outside any app it answers `none`. A folder whose package is not `@stackra/cli` or names no `stackra` bin
 *           is passed over.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 item A45 (open problem a: the launcher finds the app's pinned CLI);
 *                     front-door review of 2026-12-04 (M2, M3).
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

import { isInside } from "#node/front-door/functions/is-inside.function";
import type { AppCliSearch } from "#node/front-door/types/app-cli-search.type";

/** The package that is the CLI. */
const CLI = "@stackra/cli";

/** The `stackra` bin of a manifest: `bin` as a string (the package's one bin) or `bin.stackra`. */
function stackraBin(bin: unknown): string | undefined {
  if (typeof bin === "string") return bin;
  if (typeof bin === "object" && bin !== null) {
    const named = (bin as Record<string, unknown>)["stackra"];
    if (typeof named === "string") return named;
  }
  return undefined;
}

/** The parsed `package.json` in `folder`, or undefined when there is none or it does not parse. */
function manifestIn(folder: string): Record<string, unknown> | undefined {
  const file = join(folder, "package.json");
  if (!existsSync(file)) return undefined;
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : undefined;
  } catch {
    // A half-written file: treat the folder as having none, rather than fail the command line.
    return undefined;
  }
}

/** The version range `manifest` pins the CLI at, in any dependency field, or undefined. */
function pinOf(manifest: Record<string, unknown> | undefined): string | undefined {
  for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
    const deps = manifest?.[field];
    if (typeof deps !== "object" || deps === null) continue;
    const range = (deps as Record<string, unknown>)[CLI];
    if (typeof range === "string") return range;
  }
  return undefined;
}

/** The real path of `path`, or `path` itself when it does not exist yet. */
function real(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

/**
 * The app's root around `cwd` and the pin found on the way, or undefined outside any app.
 *
 * @param cwd - an absolute folder.
 */
function appRoot(
  cwd: string,
): { readonly root: string; readonly pin?: { range: string; manifest: string } } | undefined {
  for (let folder = cwd; ; folder = dirname(folder)) {
    const range = pinOf(manifestIn(folder));
    if (range !== undefined)
      return { root: folder, pin: { range, manifest: join(folder, "package.json") } };
    if (existsSync(join(folder, "pnpm-workspace.yaml"))) return { root: folder };
    if (dirname(folder) === folder) return undefined;
  }
}

/**
 * The app's own CLI around `cwd`.
 *
 * @param cwd - where the command was typed.
 * @example
 * findAppCli("/app/services/api"); // { kind: "found", cli: { root: "/app/node_modules/@stackra/cli", entry: ".../dist/stackra.mjs", version: "0.34.0" } }
 */
export function findAppCli(cwd: string): AppCliSearch {
  const start = resolve(cwd);
  const app = appRoot(start);
  if (app === undefined) return { kind: "none" };
  for (let folder = start; ; folder = dirname(folder)) {
    const root = join(folder, "node_modules", "@stackra", "cli");
    const manifest = manifestIn(root);
    const bin = stackraBin(manifest?.["bin"]);
    if (
      manifest?.["name"] === CLI &&
      typeof manifest["version"] === "string" &&
      bin !== undefined
    ) {
      const entry = resolve(root, bin);
      // An entry not built yet has no real path of its own: place it under the package's real folder instead.
      const realEntry = existsSync(entry) ? real(entry) : join(real(root), relative(root, entry));
      // npm would strip a bin that climbs out of its package; the launcher refuses it, by path and by real path.
      if (!isInside(entry, root) || !isInside(realEntry, real(root)))
        return {
          kind: "refused",
          reason: `this app's @stackra/cli names a bin outside its package (${bin})`,
        };
      return { kind: "found", cli: { root, entry, version: manifest["version"] } };
    }
    if (folder === app.root || dirname(folder) === folder) break;
  }
  return app.pin === undefined
    ? { kind: "none" }
    : { kind: "missing", pin: app.pin.range, manifest: app.pin.manifest };
}
