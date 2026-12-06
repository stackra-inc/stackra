/**
 * Stackra file contract:
 * Purpose: unit tests of `refreshQueries`: a ref invalidates its whole key prefix, a `queryTarget` only its input, a
 *          target covered by its query's whole prefix is dropped, and batched calls of one turn share one
 *          invalidation per key.
 * Boundary: test only; a real TanStack `QueryClient` with `invalidateQueries` spied, nothing fetched.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0079 (TanStack Query core); ADR 0260 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";
import { QueryClient } from "@tanstack/query-core";
import { vi } from "vitest";
import { z } from "zod";

import { queryRef } from "#core/functions/query-ref.function";
import { queryTarget } from "#core/functions/query-target.function";
import { refreshQueries } from "#core/functions/refresh-queries.function";

class GetOrderQuery extends queryRef("orders.order.get@1", {
  input: z.object({ orderId: z.string() }),
  output: z.object({ status: z.string() }),
}) {}

class ListOrdersQuery extends queryRef("orders.order.list@1", {
  input: z.object({ limit: z.number().int() }),
  output: z.object({ items: z.array(z.string()) }),
}) {}

/** The query keys `invalidateQueries` was called with on `client`. */
function invalidatedKeys(client: QueryClient) {
  const spy = vi.spyOn(client, "invalidateQueries");
  return () => spy.mock.calls.map(([filters]) => filters?.queryKey);
}

describe("refreshQueries", () => {
  it("invalidates a ref by its key and one input by [key, input]", async () => {
    const client = new QueryClient();
    const keys = invalidatedKeys(client);
    await refreshQueries(client, [
      ListOrdersQuery,
      queryTarget(GetOrderQuery, { orderId: "ord_1" }),
    ]);
    expect(keys()).toEqual([["orders.order.list@1"], ["orders.order.get@1", { orderId: "ord_1" }]]);
  });

  it("makes only the targeted input stale", async () => {
    const client = new QueryClient();
    client.setQueryData(["orders.order.get@1", { orderId: "ord_1" }], { status: "open" });
    client.setQueryData(["orders.order.get@1", { orderId: "ord_2" }], { status: "open" });
    await refreshQueries(client, [queryTarget(GetOrderQuery, { orderId: "ord_1" })]);
    const state = (orderId: string) =>
      client.getQueryState(["orders.order.get@1", { orderId }])?.isInvalidated;
    expect(state("ord_1")).toBe(true);
    expect(state("ord_2")).toBe(false);
  });

  it("drops an input whose whole query is also refreshed", async () => {
    const client = new QueryClient();
    const keys = invalidatedKeys(client);
    await refreshQueries(client, [queryTarget(GetOrderQuery, { orderId: "ord_1" }), GetOrderQuery]);
    expect(keys()).toEqual([["orders.order.get@1"]]);
  });

  it("does nothing for no targets", async () => {
    const client = new QueryClient();
    const keys = invalidatedKeys(client);
    await refreshQueries(client, [], { batch: true });
    expect(keys()).toEqual([]);
  });

  it("shares one refresh between the batched writes of one turn", async () => {
    const client = new QueryClient();
    const keys = invalidatedKeys(client);
    const first = refreshQueries(client, [ListOrdersQuery], { batch: true });
    const second = refreshQueries(client, [ListOrdersQuery, GetOrderQuery], { batch: true });
    expect(keys()).toEqual([]);
    await Promise.all([first, second]);
    expect(keys()).toEqual([["orders.order.list@1"], ["orders.order.get@1"]]);
    await refreshQueries(client, [ListOrdersQuery], { batch: true });
    expect(keys()).toEqual([
      ["orders.order.list@1"],
      ["orders.order.get@1"],
      ["orders.order.list@1"],
    ]);
  });

  it("refreshes at once without batch", async () => {
    const client = new QueryClient();
    const keys = invalidatedKeys(client);
    const first = refreshQueries(client, [ListOrdersQuery]);
    const second = refreshQueries(client, [ListOrdersQuery]);
    await Promise.all([first, second]);
    expect(keys()).toEqual([["orders.order.list@1"], ["orders.order.list@1"]]);
  });
});
