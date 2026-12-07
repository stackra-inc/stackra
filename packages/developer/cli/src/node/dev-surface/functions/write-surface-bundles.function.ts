/**
 * Stackra file contract:
 * Purpose: `writeSurfaceBundles(root, check)`, the surface step of `stackra gen` at a workspace root with a root runway:
 *          for each surface on a Stackra shell line (`surfaces.console.shell: stackra/console@0`), the bundle gen
 *          writes from the services' committed manifests (`emitSurfaceBundle`) into `.stackra/surfaces/<surface>/`,
 *          each file reported `written`, `current` or `removed`. Each surface folder keeps the list of files gen wrote
 *          there (`bundle-files.json`); a file on that list that the new bundle does not hold (a removed service or
 *          resource, a surface no longer on a Stackra line, a refused bundle) is removed, so no stale page survives.
 *          A surface on a line that draws no resource pages (`stackra/landing@0`) gets no resources: its bundle gives
 *          the line the seed pages of its `content` folder (`index.json` or `home.json` is `/`, `about.json` is
 *          `/about`) and loads its packages' `./landing` entries (STA-3668).
 * Boundary: reads the root `runway.yaml`, the workspace members, each `services/*` member's `stackra.manifest.json`
 *           and a landing surface's `content` JSON files;
 *           writes and removes only under `<root>/.stackra/surfaces/`, and only files on gen's own list there. A surface on any other owner's line is Runway's
 *           (`buildProduct` writes its entry from its packages). Under `check` it writes and reports nothing: the
 *           bundle is build output under `.stackra/`, never committed. A refused bundle writes nothing and returns its
 *           errors, formatted as gen prints them.
 * Runtime: node
 * Governing contract: ADR 0515 (decision 3); ADR 0436 (amendments of 2026-12-04 and 2026-12-08); ADR 0441 (root
 *                     runway surfaces); ADR 0440 (decision 3: landing pages are documents).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";

import type { StackraManifest } from "@stackra/contracts";
import { emitSurfaceBundle, formatGenError } from "@stackra/gen";
import { STACKRA_LINE_OWNER } from "@stackra/runway";
import { parse } from "yaml";

import { parseShellRef } from "#node/dev-surface/functions/parse-shell-ref.function";
import { workspaceMembers } from "#node/functions/workspace-members.function";

/** The root runway fields this step reads. */
type RootRunway = {
  readonly product?: { key?: unknown };
  readonly surfaces?: Record<
    string,
    { shell?: unknown; packages?: unknown; content?: unknown } | null
  >;
};

/** One file of a bundle and what this run did to it. */
type BundleFile = { readonly file: string; readonly status: "current" | "written" | "removed" };

/**
 * The Stackra lines whose shell draws the services' resource pages (the console). Any other Stackra line (the landing
 * line) is given its seed pages and packages only.
 */
const RESOURCE_LINES: ReadonlySet<string> = new Set(["console"]);

/** The file names that are a content folder's home page (`/`), in the order they are looked for. */
const HOME_FILES = ["index.json", "home.json"];

/**
 * The seed pages of a landing surface's `content` folder, by site path: `index.json` (else `home.json`) is `/`, and
 * every other `<name>.json` is `/<name>`. A missing folder gives none; a file that is not JSON is an error.
 */
function seedPages(
  root: string,
  content: unknown,
): {
  readonly pages: { readonly path: string; readonly document: unknown }[];
  readonly errors: string[];
} {
  if (typeof content !== "string") return { pages: [], errors: [] };
  const folder = join(root, content);
  if (!existsSync(folder)) return { pages: [], errors: [] };
  const names = readdirSync(folder)
    .filter((name) => name.endsWith(".json"))
    .toSorted();
  const home = HOME_FILES.find((name) => names.includes(name));
  const pages: { path: string; document: unknown }[] = [];
  const errors: string[] = [];
  for (const name of names) {
    // `home.json` beside `index.json` is an ordinary page, `/home`.
    const path = name === home ? "/" : `/${name.slice(0, -".json".length).toLowerCase()}`;
    try {
      pages.push({
        path,
        document: JSON.parse(readFileSync(join(folder, name), "utf8")) as unknown,
      });
    } catch {
      errors.push(`${content}/${name}: not JSON; a landing page is one experience document`);
    }
  }
  return { pages, errors };
}

/** The list of files gen wrote into a surface folder, beside them. */
const LIST = "bundle-files.json";

/** The files on the list in `folder` (repository-relative paths), or none. */
function listed(folder: string): readonly string[] {
  try {
    const value: unknown = JSON.parse(readFileSync(join(folder, LIST), "utf8"));
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

/**
 * Brings the Stackra-line surface bundles of `root` up to date.
 *
 * @param root - the workspace root (beside `pnpm-workspace.yaml` and the root `runway.yaml`).
 * @param check - `stackra gen --check`: write nothing.
 * @example
 * writeSurfaceBundles(root, false).files; // [{ file: ".stackra/surfaces/console/bundle-entry.ts", status: "written" }, …]
 */
export function writeSurfaceBundles(
  root: string,
  check: boolean,
): { readonly files: readonly BundleFile[]; readonly errors: readonly string[] } {
  const runwayFile = join(root, "runway.yaml");
  if (check || !existsSync(runwayFile)) return { files: [], errors: [] };
  const runway = (parse(readFileSync(runwayFile, "utf8")) ?? {}) as RootRunway;
  const surfaces = Object.entries(runway.surfaces ?? {}).flatMap(([surface, entry]) =>
    typeof entry?.shell === "string" &&
    parseShellRef(entry.shell).owner === STACKRA_LINE_OWNER.owner
      ? [
          {
            surface,
            line: parseShellRef(entry.shell).name,
            content: entry.content,
            packages: Array.isArray(entry.packages)
              ? entry.packages.filter((name): name is string => typeof name === "string")
              : [],
          },
        ]
      : [],
  );
  const files: BundleFile[] = [];
  // Removes the listed files of `folder` that `keep` does not hold, then rewrites (or drops) the list.
  const prune = (folder: string, keep: readonly string[]): void => {
    for (const file of listed(folder))
      if (
        !keep.includes(file) &&
        file.startsWith(".stackra/surfaces/") &&
        existsSync(join(root, file))
      ) {
        rmSync(join(root, file));
        files.push({ file, status: "removed" });
      }
    if (keep.length === 0) rmSync(join(folder, LIST), { force: true });
    else writeFileSync(join(folder, LIST), `${JSON.stringify(keep, null, 2)}\n`);
  };
  // A surface folder whose surface is no longer on a Stackra line loses gen's files.
  const surfacesDir = join(root, ".stackra", "surfaces");
  if (existsSync(surfacesDir))
    for (const name of readdirSync(surfacesDir))
      if (
        !surfaces.some(({ surface }) => surface === name) &&
        existsSync(join(surfacesDir, name, LIST))
      )
        prune(join(surfacesDir, name), []);
  if (surfaces.length === 0) return { files, errors: [] };

  // Every service's committed manifest: what the console draws comes from the services (ADR 0515 decision 3).
  const services = workspaceMembers(root).flatMap((folder) => {
    const at = relative(root, folder);
    const file = join(folder, "stackra.manifest.json");
    if (!at.startsWith("services/") || !existsSync(file)) return [];
    const manifest = JSON.parse(readFileSync(file, "utf8")) as StackraManifest;
    const member = typeof manifest.member === "string" ? manifest.member : basename(folder);
    return [{ member, folder: at, manifest }];
  });
  const product = typeof runway.product?.key === "string" ? runway.product.key : basename(root);

  const errors: string[] = [];
  for (const { surface, line, content: contentFolder, packages } of surfaces) {
    const folder = join(surfacesDir, surface);
    const resources = RESOURCE_LINES.has(line);
    const seed = resources ? { pages: [], errors: [] } : seedPages(root, contentFolder);
    const bundle =
      seed.errors.length > 0
        ? { files: [], errors: [] }
        : emitSurfaceBundle({ surface, product, services, packages, resources, pages: seed.pages });
    if (seed.errors.length > 0 || bundle.errors.length > 0) {
      errors.push(...seed.errors, ...bundle.errors.map((error) => formatGenError(error)));
      // A refused bundle leaves no earlier one to load: the console shows the refusal, not stale pages.
      prune(folder, []);
      continue;
    }
    for (const { path, content } of bundle.files) {
      const target = join(root, path);
      if (existsSync(target) && readFileSync(target, "utf8") === content) {
        files.push({ file: path, status: "current" });
        continue;
      }
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content);
      files.push({ file: path, status: "written" });
    }
    prune(
      folder,
      bundle.files.map(({ path }) => path),
    );
  }
  return { files, errors };
}
