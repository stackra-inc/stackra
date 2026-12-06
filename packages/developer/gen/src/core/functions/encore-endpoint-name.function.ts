/**
 * Stackra file contract:
 * Purpose: `encoreEndpointName`, the export name of one adapter in a service's generated Encore endpoints file: an
 *          action or query is named by its camel-cased key and version (`shop.order.cancel@1` is `shopOrderCancelV1`),
 *          a controller by its camel-cased class name (`AuthCallbackController` is `authCallbackController`).
 *          `emitEncoreApi` declares each adapter under this name and `emitEncoreWiringTest` probes it by the same one.
 * Boundary: pure; a name only, never checked against other exports (`emitEncoreApi` owns the file).
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (STA-2577 note: the adapters); ADR 0182 (decision 3: the wiring suite); STA-2838.
 */
import { camelCase } from "@stackra/support";

/**
 * The export name of an adapter.
 *
 * @param target - an action or query by its versioned key, or a controller by its class name.
 * @example
 * encoreEndpointName({ key: "shop.order.cancel@1" }); // "shopOrderCancelV1"
 * encoreEndpointName({ controller: "AuthCallbackController" }); // "authCallbackController"
 */
export function encoreEndpointName(
  target: { readonly key: string } | { readonly controller: string },
): string {
  return "key" in target ? camelCase(target.key.replace("@", "_v")) : camelCase(target.controller);
}
