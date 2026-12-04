/**
 * Stackra file contract:
 * Purpose: `writeSurfaceBundles(root, check)`, the surface step of `stackra gen` at a workspace root with a root runway:
 *          for each surface on a Stackra shell line (`surfaces.console.shell: stackra/console@0`), the bundle gen
 *          writes from the services' committed manifests (`emitSurfaceBundle`) into `.stackra/surfaces/<surface>/`,
 *          each file reported `written` or `current`.
 * Boundary: reads the root `runway.yaml`, the workspace members and each `services/*` member's `stackra.manifest.json`;
 *           writes only under `<root>/.stackra/surfaces/`. A surface on any other owner's line is Runway's
 *           (`buildProduct` writes its entry from its packages). Under `check` it writes and reports nothing: the
 *           bundle is build output under `.stackra/`, never committed. A refused bundle writes nothing and returns its
 *           errors, formatted as gen prints them.
 * Runtime: node
 * Governing contract: ADR 0515 (decision 3); ADR 0436 (amendment of 2026-12-04); ADR 0441 (root runway surfaces).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";

import type { StackraManifest } from "@stackra/contracts";
import { emitSurfaceBundle, formatGenError } from "@stackra/gen";
import { parse } from "yaml";

import { parseShellRef } from "#node/dev-surface/functions/parse-shell-ref.function";
import { workspaceMembers } from "#node/functions/workspace-members.function";
import { STACKRA_LINE_OWNER } from "#node/product/constants/stackra-line-owner.constant";

/** The root runway fields this step reads. */
type RootRunway = {
  readonly product?: { key?: unknown };
  readonly surfaces?: Record<string, { shell?: unknown; packages?: unknown } | null>;
};

/** One file of a bundle and what this run did to it. */
type BundleFile = { readonly file: string; readonly status: "current" | "written" };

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
            packages: Array.isArray(entry.packages)
              ? entry.packages.filter((name): name is string => typeof name === "string")
              : [],
          },
        ]
      : [],
  );
  if (surfaces.length === 0) return { files: [], errors: [] };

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

  const files: BundleFile[] = [];
  const errors: string[] = [];
  for (const { surface, packages } of surfaces) {
    const bundle = emitSurfaceBundle({ surface, product, services, packages });
    if (bundle.errors.length > 0) {
      errors.push(...bundle.errors.map((error) => formatGenError(error)));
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
  }
  return { files, errors };
}
