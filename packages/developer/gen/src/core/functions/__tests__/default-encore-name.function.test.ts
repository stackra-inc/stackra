/**
 * Stackra file contract:
 * Purpose: unit tests of `defaultEncoreName`: the derived name of each Encore resource kind of a service, equal to the
 *          names the emitters wrote before names were locked (STA-2933), and a refusal for a kind gen writes none of.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 20); STA-2933.
 */
import { describe, expect, it } from "@stackra/testing";

import { defaultEncoreName } from "#core/functions/default-encore-name.function";

describe("defaultEncoreName", () => {
  it("derives the service and database names from the member key", () => {
    expect(defaultEncoreName("service", "front_desk", "service")).toBe("front_desk");
    expect(defaultEncoreName("database", "frontDesk", "database")).toBe("front_desk");
  });

  it("derives event and queue topics, and their subscriptions, under the member", () => {
    expect(defaultEncoreName("topic", "commerce", "orders.order.paid.v1")).toBe(
      "commerce-event-orders-order-paid-v1",
    );
    expect(defaultEncoreName("topic", "billing", "queue.default")).toBe("billing-queue-default");
    expect(defaultEncoreName("subscription", "billing", "queue.default")).toBe(
      "billing-queue-default",
    );
    expect(defaultEncoreName("subscription", "shipping", "commerce.order.paid.v1")).toBe(
      "shipping-commerce-order-paid-v1",
    );
    expect(defaultEncoreName("subscription", "webhooks", "relay commerce.order.paid.v1")).toBe(
      "webhooks-relay",
    );
  });

  it("derives a CronJob id from the member and the locked key (STA-2932), a bucket, the cache cluster and a keyspace under the member, a secret as named", () => {
    expect(defaultEncoreName("cron", "billing", "billing.invoice.send_reminders@1")).toBe(
      "billing-billing-invoice-send-reminders-1",
    );
    expect(defaultEncoreName("cron", "loyalty_kit", "data_maintenance.outbox.prune@1")).toBe(
      "loyalty-kit-data-maintenance-outbox-prune-1",
    );
    expect(defaultEncoreName("cron", "billing", "scheduler-schedules")).toBe(
      "billing-scheduler-schedules",
    );
    expect(defaultEncoreName("bucket", "shop", "catalogue.product_images")).toBe(
      "shop-catalogue-product-images",
    );
    expect(defaultEncoreName("cluster", "front_desk", "cache")).toBe("front-desk-cache");
    expect(defaultEncoreName("keyspace", "shop", "cache.entries")).toBe("shop/cache-entries/:key");
    expect(defaultEncoreName("keyspace", "front_desk", "cache.sets")).toBe(
      "front-desk/cache-sets/:key",
    );
    expect(defaultEncoreName("secret", "shop", "STRIPE_SECRET_KEY")).toBe("STRIPE_SECRET_KEY");
  });

  it("refuses a kind gen writes no resource of", () => {
    expect(() => defaultEncoreName("gateway", "shop", "x")).toThrow(RangeError);
  });
});
