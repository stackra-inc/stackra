/**
 * Stackra file contract:
 * Purpose: `encoreAdapterTargets`, what a service's Encore endpoints file is written for: each manifest action or query
 *          with an endpoint whose class gen can import (the member's own, or a hosted package's when the host imports
 *          its root module and its manifest lists the class in `services`, as the wiring binds them), and each
 *          controller with a `path` (own, and a hosted package's `services` row with one). `emitEncoreApi` writes them
 *          and `checkEncoreEndpoints` checks the typed ones, so both see the same list.
 * Boundary: pure; reads the manifest's actions, the member's classes and its dependencies' manifests. An entry whose
 *           class is not found gets no adapter and is not listed.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (decision 2) and 0124 (Encore is generated); ADR 0295 (decision 8); ADR 0237 (STA-2577
 *                     and STA-2934 notes).
 */
import type { StackraManifest } from "@stackra/contracts";

import { ownClass } from "#core/functions/own-class.function";
import type { EncoreAdapterTargets } from "#core/types/encore-adapter-targets.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** A manifest entry, read loosely: each section's entries are open records. */
type Entry = Readonly<Record<string, unknown>>;

/**
 * The actions, queries and controllers a service's Encore endpoints file adapts.
 *
 * @param ir - the member read by discovery.
 * @param manifest - the manifest built from `ir`, whose entries carry the derived endpoints.
 * @example
 * encoreAdapterTargets(ir, manifest).actions[0]?.className; // "CancelOrderAction"
 */
export function encoreAdapterTargets(
  ir: MemberIR,
  manifest: StackraManifest,
): EncoreAdapterTargets {
  // A hosted package's module surface, as the wiring binds it: the classes its manifest lists in `services` (with the
  // entry each is exported from), for a dependency whose root module the host imports (its manifest names the file).
  const hosted = new Map<string, Entry[]>();
  for (const { package: name, manifest: dependency } of ir.dependencies) {
    const root = dependency.modules?.find((candidate) => candidate.key === dependency.member);
    const listed = dependency["services"];
    if (typeof root?.["file"] !== "string" || dependency.kind === "app" || !Array.isArray(listed))
      continue;
    hosted.set(name, listed as Entry[]);
  }
  const actions: EncoreAdapterTargets["actions"][number][] = [];
  for (const entry of (manifest.actions ?? []) as readonly Entry[]) {
    const endpoint = entry["endpoint"] as { method?: unknown; path?: unknown } | false | undefined;
    if (typeof endpoint !== "object") continue;
    let className: string | undefined;
    let importPath: string | undefined;
    if (typeof entry["from"] === "string") {
      const row = hosted
        .get(entry["from"])
        ?.find((candidate) => candidate["class"] === entry["class"]);
      if (typeof row?.["from"] === "string") {
        className = String(row["class"]);
        importPath = row["from"];
      }
    } else {
      const declared = ownClass(ir, entry["class"], entry["module"]);
      className = declared?.name;
      importPath = declared?.importPath;
    }
    if (className === undefined || importPath === undefined) continue;
    actions.push({
      entry,
      key: String(entry["key"]),
      method: String(endpoint.method),
      path: String(endpoint.path),
      className,
      importPath,
      hosted: typeof entry["from"] === "string" ? entry["from"] : undefined,
    });
  }
  const controllers = [
    ...ir.classes
      .filter((declared) => declared.kind === "controller" && declared.abstract !== true)
      .map((declared) => ({
        name: declared.name,
        from: declared.importPath,
        path: declared.options["path"],
      })),
    ...[...hosted.values()].flat().map((row) => ({
      name: String(row["class"]),
      from: String(row["from"]),
      path: row["path"],
    })),
  ].flatMap((controller) =>
    typeof controller.path === "string" ? [{ ...controller, path: controller.path }] : [],
  );
  return { actions, controllers };
}
