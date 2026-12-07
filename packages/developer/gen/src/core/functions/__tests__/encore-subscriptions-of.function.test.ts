/**
 * Stackra file contract:
 * Purpose: unit tests of `encoreSubscriptionsOf`: a typed listener of the service's own integration event subscribes
 *          on `./events`, with its class; a relay listener hears the own topics and each sibling's, and a typed
 *          listener of a wire the relay hears gets no second subscription; each source names its producing service
 *          (STA-1792); nothing for a package or a quiet service.
 * Boundary: test only; runs on the IR fixtures and the manifests built from them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0260 (decision 4); STA-1302; STA-2933; STA-1792.
 */
import { describe, expect, it } from "@stackra/testing";

import { buildManifest } from "#core/functions/build-manifest.function";
import { encoreSubscriptionsOf } from "#core/functions/encore-subscriptions-of.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";
import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";

/** A listener of commerce's own `OrderPaid`. */
const OWN: DeclaredClass = {
  name: "AuditOnOrderPaidListener",
  kind: "listener",
  module: "orders",
  file: "src/modules/orders/listeners/audit-on-order-paid.listener.ts",
  importPath: "#modules/orders/listeners/audit-on-order-paid.listener",
  options: {},
  deps: [],
  facets: [],
  methods: ["handle"],
  handle: { event: { name: "OrderPaid", from: "#modules/orders/events/order-paid.event" } },
  refusals: [],
  statics: {},
  traits: [],
};

/** A relay listener. */
const RELAY: DeclaredClass = {
  ...OWN,
  name: "FanOutListener",
  file: "src/modules/orders/listeners/fan-out.listener.ts",
  importPath: "#modules/orders/listeners/fan-out.listener",
  handle: { relay: true },
};

/** The plan of `ir` over the manifest built from it. */
function planOf(ir: MemberIR): ReturnType<typeof encoreSubscriptionsOf> {
  return encoreSubscriptionsOf(ir, buildManifest(ir).manifest);
}

describe("encoreSubscriptionsOf", () => {
  it("subscribes a typed listener of an own integration event on ./events", () => {
    expect(planOf({ ...COMMERCE_IR, classes: [...COMMERCE_IR.classes, OWN] })).toEqual({
      typed: [{ from: "./events", wires: ["orders.order.paid.v1"], producer: "commerce" }],
      listeners: { "orders.order.paid.v1": "AuditOnOrderPaidListener" },
    });
  });

  it("relays the own topics and each sibling's, and subscribes no typed listener twice", () => {
    const plan = planOf({
      ...COMMERCE_IR,
      classes: [...COMMERCE_IR.classes, OWN, RELAY],
      publishers: [
        { member: "billing", folder: "billing", manifest: buildManifest(BILLING_IR).manifest },
      ],
    });
    expect(plan).toEqual({
      relay: {
        class: "FanOutListener",
        sources: [
          { from: "./events", wires: ["orders.order.paid.v1"], producer: "commerce" },
          {
            from: "../../../billing/stackra-encore/billing/events",
            wires: ["billing.invoice.issued.v2"],
            producer: "billing",
          },
        ],
      },
      typed: [],
      listeners: {},
    });
  });

  it("plans nothing for a package or a service with no listener", () => {
    expect(planOf(LOYALTY_KIT_IR)).toEqual({ typed: [], listeners: {} });
    expect(planOf(COMMERCE_IR)).toEqual({ typed: [], listeners: {} });
  });
});
