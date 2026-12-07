/**
 * Stackra file contract:
 * Purpose: `integrationWireNames`, the integration event wire names a manifest publishes (`orders.order.paid.v1`),
 *          sorted and without repeats: a service's own and its hosted packages', as its outbox publishes them.
 * Boundary: pure; reads the manifest's `events` only. The events target declares one Pub/Sub topic per name in the
 *           generated Encore app, and the boot hands the same list to the outbox relay, which refuses any other wire
 *           name (STA-1792).
 * Runtime: isomorphic
 * Governing contract: ADR 0141 (decision 2: wire names); ADR 0148 (decision 3); ADR 0509 (decision 7) and ADR 0511
 *                     (decision 11: the verified producer); STA-2933.
 */
import type { StackraManifest } from "@stackra/contracts";

/**
 * The integration event wire names `manifest` publishes, sorted.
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
