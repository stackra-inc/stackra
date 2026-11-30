/**
 * Stackra file contract:
 * Purpose: `encoreNameOf`, the Encore name an emitter writes for one resource of a service: the name its manifest's
 *          `encore.resources` records (locked, or adopted from `defineService({ encore })`), else the derived one
 *          (`defaultEncoreName`), for a manifest built without the section (a package's, or one built by hand).
 * Boundary: pure; reads the manifest only. Every Encore emitter names a resource through this, so the name the
 *           manifest locks is the name Encore provisions.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 20 and 22); STA-2933.
 */
import type { StackraManifest } from "@stackra/contracts";

import { defaultEncoreName } from "#core/functions/default-encore-name.function";

/**
 * The Encore name of the `kind` resource of `subject`.
 *
 * @param manifest - the service's manifest, as this run built it.
 * @param kind - the resource kind (`topic`, `subscription`, ...).
 * @param subject - what it is the resource of (`orders.order.paid.v1`, `relay orders.order.paid.v1`, ...).
 * @example
 * encoreNameOf(manifest, "database", "database"); // "commerce", or the adopted name
 */
export function encoreNameOf(manifest: StackraManifest, kind: string, subject: string): string {
  const row = manifest.encore?.resources.find(
    (resource) => resource.kind === kind && resource.subject === subject,
  );
  return row?.name ?? defaultEncoreName(kind, manifest.member, subject);
}
