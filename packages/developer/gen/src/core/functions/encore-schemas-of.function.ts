/**
 * Stackra file contract:
 * Purpose: `encoreSchemasOf`, every manifest schema a service's typed Encore endpoints may reference by key: its own
 *          manifest's `schemas`, then each dependency manifest's for a hosted entry (the member's own win a key both
 *          hold).
 * Boundary: pure; reads manifests only, never source.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (STA-2934 note); ADR 0294 (a dependency is described by its manifest).
 */
import type { StackraManifest } from "@stackra/contracts";

import type { MemberIR } from "#core/types/member-ir.type";

/** A manifest's `schemas` as a record, or none. */
function schemasIn(manifest: StackraManifest): Readonly<Record<string, unknown>> {
  const schemas = manifest.schemas;
  return typeof schemas === "object" && schemas !== null && !Array.isArray(schemas)
    ? (schemas as Readonly<Record<string, unknown>>)
    : {};
}

/**
 * The schemas a typed endpoint of `ir` can reach, by key.
 *
 * @param ir - the member read by discovery.
 * @param manifest - the manifest built from `ir`.
 * @example
 * encoreSchemasOf(ir, manifest)["shop.CancelOrderInput"]; // { type: "object", ... }
 */
export function encoreSchemasOf(
  ir: MemberIR,
  manifest: StackraManifest,
): Readonly<Record<string, unknown>> {
  return Object.assign(
    {},
    ...ir.dependencies.map((dependency) => schemasIn(dependency.manifest)),
    schemasIn(manifest),
  ) as Readonly<Record<string, unknown>>;
}
