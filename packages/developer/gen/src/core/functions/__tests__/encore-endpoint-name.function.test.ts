/**
 * Stackra file contract:
 * Purpose: unit tests of `encoreEndpointName`: an action or query is named by its camel-cased key and version, a
 *          controller by its camel-cased class name, the names `emitEncoreApi` declares and the wiring suite probes.
 * Boundary: test only; pure output.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0237 (STA-2577 note); STA-2838.
 */
import { describe, expect, it } from "@stackra/testing";

import { encoreEndpointName } from "#core/functions/encore-endpoint-name.function";

describe(encoreEndpointName, () => {
  it("names an action or query by its key and version", () => {
    expect(encoreEndpointName({ key: "shop.order.cancel@1" })).toBe("shopOrderCancelV1");
    expect(encoreEndpointName({ key: "orders.health.check@2" })).toBe("ordersHealthCheckV2");
  });

  it("names a controller by its class name", () => {
    expect(encoreEndpointName({ controller: "AuthCallbackController" })).toBe(
      "authCallbackController",
    );
  });
});
