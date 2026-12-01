/**
 * Stackra file contract:
 * Purpose: unit tests of `integrationWireNames`: the integration event wire names of a manifest, sorted, once each;
 *          a domain event and an unnamed entry are left out.
 * Boundary: test only; hand-built manifests.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0141 (decision 2); STA-2933.
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { integrationWireNames } from "#core/functions/integration-wire-names.function";

/** A manifest with these events. */
function withEvents(events: NonNullable<StackraManifest["events"]>): StackraManifest {
  return { member: "orders", package: "@acme/orders", version: "0.1.0", events };
}

describe("integrationWireNames", () => {
  it("lists the integration wire names, sorted and once each", () => {
    const event = { module: "orders", class: "OrderPaid", kind: "integration" };
    expect(
      integrationWireNames(
        withEvents([
          { ...event, name: "orders.order.paid.v1" },
          { ...event, name: "orders.order.cancelled.v1", class: "OrderCancelled" },
          { ...event, name: "orders.order.paid.v1", from: "@acme/orders" },
          { ...event, name: "orders.order.placed", kind: "domain", class: "OrderPlaced" },
        ]),
      ),
    ).toEqual(["orders.order.cancelled.v1", "orders.order.paid.v1"]);
    expect(integrationWireNames(withEvents([]))).toEqual([]);
  });
});
