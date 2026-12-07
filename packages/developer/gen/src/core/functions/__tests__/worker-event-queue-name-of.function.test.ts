/**
 * Stackra file contract:
 * Purpose: unit tests of `workerEventQueueNameOf`: an event published by the service itself is named by its own
 *          manifest, one published by a relayed sibling by the sibling's (an adopted topic name included), and a wire
 *          no manifest publishes by the service's own manifest.
 * Boundary: test only; runs on the IR fixtures and the manifests built from them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4); STA-2933 (adopted names).
 */
import { describe, expect, it } from "@stackra/testing";

import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { buildManifest } from "#core/functions/build-manifest.function";
import { workerEventQueueNameOf } from "#core/functions/worker-event-queue-name-of.function";
import type { MemberIR } from "#core/types/member-ir.type";

/** Commerce with billing as a publishing sibling, whose manifest is built from `billing`. */
function commerceWith(billing: MemberIR): MemberIR {
  return {
    ...COMMERCE_IR,
    publishers: [
      { member: "billing", folder: "billing", manifest: buildManifest(billing).manifest },
    ],
  };
}

describe(workerEventQueueNameOf, () => {
  const ir = commerceWith(BILLING_IR);
  const manifest = buildManifest(ir).manifest;

  it("names an own event by the service's own manifest", () => {
    expect(workerEventQueueNameOf(ir, manifest, "orders.order.paid.v1")).toBe(
      "commerce-event-orders-order-paid-v1",
    );
  });

  it("names a sibling's event by the sibling's manifest", () => {
    expect(workerEventQueueNameOf(ir, manifest, "billing.invoice.issued.v2")).toBe(
      "billing-event-billing-invoice-issued-v2",
    );
  });

  it("takes the topic name the publisher adopts", () => {
    const adopted = commerceWith({
      ...BILLING_IR,
      encore: { topics: { "billing.invoice.issued.v2": "invoices" } },
    });
    expect(workerEventQueueNameOf(adopted, manifest, "billing.invoice.issued.v2")).toBe("invoices");
  });

  it("names a wire no manifest publishes by the service's own manifest", () => {
    expect(workerEventQueueNameOf(ir, manifest, "nobody.thing.done.v1")).toBe(
      "commerce-event-nobody-thing-done-v1",
    );
  });
});
