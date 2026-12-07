/**
 * Stackra file contract:
 * Purpose: unit tests of `workerEventOwnersOf`: a relay service maps its own topic's queue to itself and each
 *          sibling's to that sibling, keyed by the queue name `workerQueuesOf` lists; a typed listener of an own event
 *          maps its queue to the service itself; a package, or a service that subscribes to nothing, gets no owner.
 * Boundary: test only; runs on the IR fixtures and the manifests built from them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4); ADR 0511 (decision 11: the verified producer).
 */
import { describe, expect, it } from "@stackra/testing";

import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";
import { buildManifest } from "#core/functions/build-manifest.function";
import { workerEventOwnersOf } from "#core/functions/worker-event-owners-of.function";
import { workerQueuesOf } from "#core/functions/worker-queues-of.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";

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

/** A relay listener, which subscribes the service to its own and its siblings' integration topics. */
const RELAY: DeclaredClass = {
  ...OWN,
  name: "FanOutListener",
  file: "src/modules/orders/listeners/fan-out.listener.ts",
  importPath: "#modules/orders/listeners/fan-out.listener",
  handle: { relay: true },
};

/** The owners of `ir` over the manifest built from it, as a plain object. */
function ownersOf(ir: MemberIR): Record<string, string> {
  return Object.fromEntries(workerEventOwnersOf(ir, buildManifest(ir).manifest));
}

describe(workerEventOwnersOf, () => {
  it("gives a relay service itself for its own topic and each sibling for the sibling's", () => {
    const ir: MemberIR = {
      ...COMMERCE_IR,
      classes: [...COMMERCE_IR.classes, RELAY],
      publishers: [
        { member: "billing", folder: "billing", manifest: buildManifest(BILLING_IR).manifest },
      ],
    };
    expect(ownersOf(ir)).toEqual({
      "billing-event-billing-invoice-issued-v2": "billing",
      "commerce-event-orders-order-paid-v1": "commerce",
    });
    // keyed by the very names the queue planner lists, so the entry finds each consumed queue's owner
    const consumed = workerQueuesOf(ir, buildManifest(ir).manifest)
      .filter((queue) => queue.carries === "events" && queue.consume)
      .map((queue) => queue.name);
    expect(Object.keys(ownersOf(ir)).sort()).toEqual(consumed.sort());
  });

  it("gives a typed listener of an own event the service itself", () => {
    expect(ownersOf({ ...COMMERCE_IR, classes: [...COMMERCE_IR.classes, OWN] })).toEqual({
      "commerce-event-orders-order-paid-v1": "commerce",
    });
  });

  it("gives no owner to a package or a service that subscribes to nothing", () => {
    expect(ownersOf(LOYALTY_KIT_IR)).toEqual({});
    expect(ownersOf(COMMERCE_IR)).toEqual({});
  });
});
