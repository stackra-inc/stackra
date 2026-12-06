/**
 * Stackra file contract:
 * Purpose: `liveQueryRows`, the live queries of a manifest (its own and its hosted packages'): each query with
 *          `cache.invalidateOn`, printed as a row of its permission, its refresh audience and the invalidating events'
 *          wire names, for the `LIVE_QUERIES` table of a generated boot.
 * Boundary: pure; shared by the engine boot (`emitBoot`) and the Workers boot (`emitWorkerBoot`).
 * Runtime: isomorphic
 * Governing contract: ADR 0315 (decision 1); ADR 0542 (decision 1: the Workers boot).
 */
import type { StackraManifest } from "@stackra/contracts";

/** A manifest entry, read loosely. */
type Entry = Readonly<Record<string, unknown>>;

/**
 * The live queries of `manifest` (its own and its hosted packages'): each query with `cache.invalidateOn`, printed as
 * a row of its permission, its refresh audience (the caller's own for `per: principal`, the scope's otherwise) and the
 * invalidating events' wire names.
 *
 * @param manifest - the manifest built from the member, or undefined before it is built.
 * @example
 * liveQueryRows(manifest); // ['  { permission: "notes.read", audience: BroadcastAudience.Principal, invalidateOn: ["notes.note_created"] },']
 */
export function liveQueryRows(manifest: StackraManifest | undefined): string[] {
  return ((manifest?.actions ?? []) as readonly Entry[]).flatMap((entry) => {
    const cache = entry["cache"] as
      | { readonly per?: unknown; readonly invalidateOn?: unknown }
      | undefined;
    const names = Array.isArray(cache?.invalidateOn)
      ? cache.invalidateOn.filter((name): name is string => typeof name === "string")
      : [];
    const permission = entry["permission"];
    if (entry["kind"] !== "query" || names.length === 0 || typeof permission !== "string")
      return [];
    const audience =
      cache?.per === undefined || cache.per === "principal"
        ? "BroadcastAudience.Principal"
        : "BroadcastAudience.Scope";
    return [
      `  { permission: ${JSON.stringify(permission)}, audience: ${audience}, invalidateOn: ${JSON.stringify(names)} },`,
    ];
  });
}
