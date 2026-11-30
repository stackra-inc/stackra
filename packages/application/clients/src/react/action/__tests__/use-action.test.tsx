/**
 * Stackra file contract:
 * Purpose: unit tests of `useAction`: `isAllowed` follows the session (true without one), `run` sends through the
 *          transport and resolves the answer, a refusal rejects `run`, `onSettled` follows every run after its
 *          refresh, and the answer-driven and settled refreshes reach the cache.
 * Boundary: test only; the hook's result is taken from a string render and `run` is called after it, over the client
 *           fake and a stand-in session and cache.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0260 (decision 4); ADR 0208 (permissions).
 */
import { Container } from "@stackra/container";
import type { Token } from "@stackra/container";
import { ContainerProvider } from "@stackra/container/react";
import { isRefusal } from "@stackra/errors";
import { refusal } from "@stackra/errors/testing";
import { ServerStateCache } from "@stackra/query";
import { describe, expect, it } from "@stackra/testing";
import { QueryClient } from "@tanstack/query-core";
import { renderToString } from "react-dom/server";
import { vi } from "vitest";
import { z } from "zod";

import { RefreshMoment } from "#contracts/enums/refresh-moment.enum";
import { ClientSession } from "#contracts/ports/client-session.port";
import { ClientTransport } from "#contracts/ports/client-transport.port";
import { actionRef } from "#core/functions/action-ref.function";
import { queryRef } from "#core/functions/query-ref.function";
import { queryTarget } from "#core/functions/query-target.function";
import { refusalRef } from "#core/functions/refusal-ref.function";
import { useAction } from "#react/action/use-action";
import type { UseActionOptions } from "#react/action/use-action-options.type";
import type { UseActionResult } from "#react/action/use-action-result.type";
import { ClientFake } from "#testing/client.fake";

class CancelOrderAction extends actionRef("orders.order.cancel@1", {
  input: z.object({ orderId: z.string() }),
  output: z.object({ status: z.string() }),
}) {}

class GetOrderQuery extends queryRef("orders.order.get@1", {
  input: z.object({ orderId: z.string() }),
  output: z.object({ status: z.string() }),
}) {}

class OrderNotPayableError extends refusalRef("orders.order_not_payable") {}

/** A session holding exactly `permissions`. */
class StubSession extends ClientSession {
  private readonly permissions: readonly string[];

  constructor(permissions: readonly string[]) {
    super();
    this.permissions = permissions;
  }

  headers(): Promise<Readonly<Record<string, string>>> {
    return Promise.resolve({});
  }

  can(permission: string): boolean {
    return this.permissions.includes(permission);
  }
}

/** Hands the hook's result to `report`. */
function Probe({
  report,
}: {
  readonly report: (result: UseActionResult<typeof CancelOrderAction>) => void;
}) {
  report(useAction(CancelOrderAction));
  return null;
}

/** The hook's result under a container over `fake`, with `session` when given. */
async function actionOf(
  fake: ClientFake,
  session?: ClientSession,
): Promise<UseActionResult<typeof CancelOrderAction>> {
  const cache = Object.assign(Object.create(ServerStateCache.prototype) as ServerStateCache, {
    client: new QueryClient(),
    watch: () => () => undefined,
  });
  const overrides = new Map<Token, object>([
    [ClientTransport, fake],
    [ServerStateCache, cache],
  ]);
  if (session !== undefined) overrides.set(ClientSession, session);
  const container = await Container.create([], { overrides });
  let result: UseActionResult<typeof CancelOrderAction> | undefined;
  renderToString(
    <ContainerProvider container={container}>
      <Probe
        report={(value) => {
          result = value;
        }}
      />
    </ContainerProvider>,
  );
  if (result === undefined) throw new Error("the probe did not render");
  return result;
}

/** Hands the hook's result with `options` to `report`. */
function WithOptions({
  options,
  report,
}: {
  readonly options: UseActionOptions<typeof CancelOrderAction>;
  readonly report: (result: UseActionResult<typeof CancelOrderAction>) => void;
}) {
  report(useAction(CancelOrderAction, options));
  return null;
}

/** The hook's result with `options` under a container over `fake` and `client`. */
async function actionWith(
  fake: ClientFake,
  options: UseActionOptions<typeof CancelOrderAction>,
  client = new QueryClient(),
): Promise<UseActionResult<typeof CancelOrderAction>> {
  const cache = Object.assign(Object.create(ServerStateCache.prototype) as ServerStateCache, {
    client,
    watch: () => () => undefined,
  });
  const container = await Container.create([], {
    overrides: new Map<Token, object>([
      [ClientTransport, fake],
      [ServerStateCache, cache],
    ]),
  });
  let result: UseActionResult<typeof CancelOrderAction> | undefined;
  renderToString(
    <ContainerProvider container={container}>
      <WithOptions
        options={options}
        report={(value) => {
          result = value;
        }}
      />
    </ContainerProvider>,
  );
  if (result === undefined) throw new Error("the probe did not render");
  return result;
}

describe("useAction", () => {
  it("is allowed when the session holds the permission, or when no session is bound", async () => {
    expect(
      (await actionOf(new ClientFake(), new StubSession(["orders.order.cancel"]))).isAllowed,
    ).toBe(true);
    expect((await actionOf(new ClientFake(), new StubSession([]))).isAllowed).toBe(false);
    expect((await actionOf(new ClientFake())).isAllowed).toBe(true);
  });

  it("runs the action through the transport", async () => {
    const fake = new ClientFake();
    fake.on(CancelOrderAction).returns({ status: "cancelled" });
    const cancel = await actionOf(fake);
    expect(cancel.isPending).toBe(false);
    expect(await cancel.run({ orderId: "ord_1" })).toEqual({
      queued: false,
      data: { status: "cancelled" },
    });
    expect(fake.called(CancelOrderAction)).toEqual([{ orderId: "ord_1" }]);
  });

  it("rejects a run with the producer's refusal", async () => {
    const fake = new ClientFake();
    fake.on(CancelOrderAction).throws(refusal(OrderNotPayableError));
    const cancel = await actionOf(fake);
    await expect(cancel.run({ orderId: "ord_1" })).rejects.toSatisfy((error) =>
      isRefusal(error, OrderNotPayableError),
    );
  });

  it("calls onSettled with the result after the refresh", async () => {
    const fake = new ClientFake();
    fake.on(CancelOrderAction).returns({ status: "cancelled" });
    const client = new QueryClient();
    const order: string[] = [];
    vi.spyOn(client, "invalidateQueries").mockImplementation(() => {
      order.push("refresh");
      return Promise.resolve();
    });
    const onSettled = vi.fn(() => {
      order.push("settled");
    });
    const cancel = await actionWith(fake, { invalidates: [GetOrderQuery], onSettled }, client);
    await cancel.run({ orderId: "ord_1" });
    expect(onSettled).toHaveBeenCalledWith({
      input: { orderId: "ord_1" },
      result: { queued: false, data: { status: "cancelled" } },
    });
    expect(order).toEqual(["refresh", "settled"]);
  });

  it("calls onSettled with the refusal and still rejects with it", async () => {
    const fake = new ClientFake();
    fake.on(CancelOrderAction).throws(refusal(OrderNotPayableError));
    const onSettled = vi.fn();
    const cancel = await actionWith(fake, { onSettled });
    await expect(cancel.run({ orderId: "ord_1" })).rejects.toSatisfy((error) =>
      isRefusal(error, OrderNotPayableError),
    );
    expect(onSettled).toHaveBeenCalledTimes(1);
    const [settlement] = onSettled.mock.calls[0] as [{ input: unknown; error: unknown }];
    expect(settlement.input).toEqual({ orderId: "ord_1" });
    expect(isRefusal(settlement.error, OrderNotPayableError)).toBe(true);
  });

  it("rejects the run when onSettled throws", async () => {
    const fake = new ClientFake();
    fake.on(CancelOrderAction).returns({ status: "cancelled" });
    const cancel = await actionWith(fake, {
      onSettled: () => {
        throw new Error("toast failed");
      },
    });
    await expect(cancel.run({ orderId: "ord_1" })).rejects.toThrow("toast failed");
  });

  it("refreshes what the answer names and refreshes on settled", async () => {
    const fake = new ClientFake();
    fake.on(CancelOrderAction).throws(refusal(OrderNotPayableError));
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const cancel = await actionWith(
      fake,
      { invalidates: [GetOrderQuery], refreshOn: RefreshMoment.Settled, batchRefresh: true },
      client,
    );
    await expect(cancel.run({ orderId: "ord_1" })).rejects.toThrow();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["orders.order.get@1"] });
    const answered = new ClientFake();
    answered.on(CancelOrderAction).returns({ status: "cancelled" });
    const named = await actionWith(
      answered,
      { refreshFrom: (_data, input) => [queryTarget(GetOrderQuery, { orderId: input.orderId })] },
      client,
    );
    await named.run({ orderId: "ord_2" });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["orders.order.get@1", { orderId: "ord_2" }],
    });
  });
});
