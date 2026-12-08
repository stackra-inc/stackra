/**
 * Stackra file contract:
 * Purpose: unit tests of `registerEventNames`: a row maps an integration event to its locked wire name both ways; a
 *          later row for the class replaces its name; a class that is not an integration event, an empty name and a
 *          name another class holds are refused, unless one of the two is a consumed mirror (one process hosting the
 *          producer and a consumer), which is kept beside the producer's class in either order.
 * Boundary: test only; the registry is cleared before each test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0141 (2026-10-23 note); ADR 0294 (decision 20); STA-1387.
 */
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { DomainEvent } from "#core/bases/domain-event.base";
import { IntegrationEvent } from "#core/bases/integration-event.base";
import { EVENT_NAMES } from "#core/constants/event-names.constant";
import { registerEventNames } from "#core/functions/register-event-names.function";

class OrderPaid extends IntegrationEvent({ name: "order.paid" }) {}

class OrderShipped extends IntegrationEvent({ name: "order.shipped" }) {}

class PointsRedeemed extends DomainEvent {}

describe(registerEventNames, () => {
  beforeEach(() => {
    EVENT_NAMES.byName.clear();
    EVENT_NAMES.names.clear();
    EVENT_NAMES.mirrors.clear();
  });

  it("maps an integration event to its wire name both ways", () => {
    registerEventNames([{ type: OrderPaid, name: "orders.order.paid.v1" }]);
    expect(EVENT_NAMES.names.get(OrderPaid)).toBe("orders.order.paid.v1");
    expect(EVENT_NAMES.byName.get("orders.order.paid.v1")).toBe(OrderPaid);
  });

  it("replaces a class's earlier name", () => {
    registerEventNames([{ type: OrderPaid, name: "order.paid.v1" }]);
    registerEventNames([{ type: OrderPaid, name: "orders.order.paid.v1" }]);
    expect(EVENT_NAMES.byName.has("order.paid.v1")).toBe(false);
    expect(EVENT_NAMES.byName.get("orders.order.paid.v1")).toBe(OrderPaid);
  });

  it("refuses a wrong row", () => {
    expect(() =>
      registerEventNames([{ type: PointsRedeemed, name: "points.redeemed.v1" }]),
    ).toThrow(TypeError);
    expect(() => registerEventNames([{ type: OrderPaid, name: "" }])).toThrow(TypeError);
    registerEventNames([{ type: OrderPaid, name: "orders.order.paid.v1" }]);
    expect(() =>
      registerEventNames([{ type: OrderShipped, name: "orders.order.paid.v1" }]),
    ).toThrow(/share the wire name/);
  });

  it("keeps a consumed mirror beside the producer's class, in either order", () => {
    // What gen writes in `#stackra/clients/<service>`: an integration event with its wire name and payload as statics.
    class PaidMirror extends IntegrationEvent({ name: "order.paid" }) {
      static readonly eventName = "orders.order.paid.v1";

      static readonly payload = {};
    }
    registerEventNames([{ type: PaidMirror, name: "orders.order.paid.v1" }]);
    registerEventNames([{ type: OrderPaid, name: "orders.order.paid.v1" }]);
    expect(EVENT_NAMES.byName.get("orders.order.paid.v1")).toBe(OrderPaid);
    expect(EVENT_NAMES.mirrors.get("orders.order.paid.v1")).toEqual([PaidMirror]);
    registerEventNames([{ type: PaidMirror, name: "orders.order.paid.v1" }]);
    expect(EVENT_NAMES.byName.get("orders.order.paid.v1")).toBe(OrderPaid);
    expect(EVENT_NAMES.mirrors.get("orders.order.paid.v1")).toEqual([PaidMirror]);
    expect(EVENT_NAMES.names.get(PaidMirror)).toBe("orders.order.paid.v1");
  });
});
