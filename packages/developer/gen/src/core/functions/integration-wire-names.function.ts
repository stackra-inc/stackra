/**
 * Stackra file contract:
 * Purpose: `integrationWireNames`, the integration event wire names a manifest publishes (`orders.order.paid.v1`),
 *          sorted and without repeats: one Pub/Sub topic each in the generated Encore app.
 * Boundary: pure; reads the manifest's events, the hosted packages' included, as the outbox publishes them.
 * Runtime: isomorphic
 * Governing contract: ADR 0141 (decision 2: wire names); ADR 0148 (decision 3); STA-2933.
 */
import type { StackraManifest } from "@stackra/contracts";

/**
 * The sorted integration wire names of a manifest.
 *
 * @example
 * integrationWireNames(manifest); // ["orders.order.paid.v1"]
 */
export function integrationWireNames(manifest: StackraManifest): string[] {
  return [
    ...new Set(
      (manifest.events ?? [])
        .filter((event) => event.kind === "integration" && typeof event["name"] === "string")
        .map((event) => String(event["name"])),
    ),
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  ].sort();
}
