/**
 * Stackra file contract:
 * Purpose: unit tests of `createWorkerBundle`: the member table refused when empty, misnamed, duplicated or mounted
 *          twice; public requests routed to the member with the longest mount, the mount stripped; the bundle's own
 *          version route, liveness and readiness (every member's ready probe, no member named in the body); the
 *          fallback and the 404 envelope; in-process calls to `https://<member>.stackra.internal` answered by that
 *          member with the caller's bindings and `waitUntil`, other hosts handed to the wrapped fetch, an unknown
 *          internal host refused; queue batches routed by exact and per-environment-prefixed names, an unknown queue
 *          retried; a Cron Trigger fanned out to every member that lists it, each step run even when one fails; and
 *          the tick route (off without its secret, 401 on a wrong bearer, 405 on a GET, 400 without a cron, 404 on an
 *          expression no member runs, 200 with the count).
 * Boundary: test only; hand-written `WorkerService` fakes stand in for gen's Workers entries, and `globalThis.fetch`
 *           is restored after every test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08); STA-3622.
 */
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { createWorkerBundle } from "#worker/functions/create-worker-bundle.function";
import type { WorkerExecutionContext } from "#worker/types/worker-execution-context.type";
import type { WorkerMessageBatch } from "#worker/types/worker-message-batch.type";
import type { WorkerScheduledController } from "#worker/types/worker-scheduled-controller.type";
import type { WorkerService } from "#worker/types/worker-service.type";

/** What a fake service saw. */
interface Seen {
  readonly paths: string[];
  readonly envs: unknown[];
  readonly batches: string[];
  readonly crons: string[];
}

/** A fake service: answers `{ service, path }`, records what it saw, and may fail its crons or its readiness. */
function fakeService(
  name: string,
  behaviour: { readonly failCron?: boolean; readonly notReady?: boolean } = {},
): { readonly service: WorkerService; readonly seen: Seen } {
  const seen: Seen = { paths: [], envs: [], batches: [], crons: [] };
  const service: WorkerService = {
    fetch(request, env) {
      const path = new URL(request.url).pathname;
      seen.paths.push(path);
      seen.envs.push(env);
      if (path === "/readyz" && behaviour.notReady === true)
        return Promise.resolve(Response.json({ status: "not_ready" }, { status: 503 }));
      return Promise.resolve(Response.json({ service: name, path }));
    },
    queue(batch) {
      seen.batches.push(batch.queue);
      return Promise.resolve();
    },
    scheduled(controller) {
      seen.crons.push(controller.cron);
      return behaviour.failCron === true
        ? Promise.reject(new Error(`${name} failed`))
        : Promise.resolve();
    },
  };
  return { service, seen };
}

/** An execution context that records what it was asked to wait for. */
function context(): WorkerExecutionContext & { readonly waited: Promise<unknown>[] } {
  const waited: Promise<unknown>[] = [];
  return {
    waited,
    waitUntil: (promise) => {
      waited.push(promise);
    },
    passThroughOnException: () => {},
    props: undefined,
  };
}

/** A batch of `queue` with one message, that records whether that message (or the batch) was retried. */
function batchOf(queue: string): WorkerMessageBatch & { retried: boolean } {
  const batch: WorkerMessageBatch & { retried: boolean } = {
    queue,
    messages: [
      {
        id: "msg_1",
        timestamp: new Date(0),
        body: {},
        attempts: 1,
        ack: () => {},
        retry: () => {
          batch.retried = true;
        },
      },
    ],
    retried: false,
    ackAll: () => {},
    retryAll: () => {
      batch.retried = true;
    },
  };
  return batch;
}

/** A Cron Trigger firing that records whether it asked for no retry. */
function firing(cron: string): WorkerScheduledController & { dropped: boolean } {
  const controller = {
    cron,
    scheduledTime: 0,
    dropped: false,
    noRetry: () => {
      controller.dropped = true;
    },
  };
  return controller;
}

let original: typeof globalThis.fetch;

beforeEach(() => {
  original = globalThis.fetch;
});

afterEach(() => {
  globalThis.fetch = original;
});

describe("createWorkerBundle: the member table", () => {
  const { service } = fakeService("orders");

  it("refuses no member, a name that is no host label, a name or a mount listed twice", () => {
    expect(() => createWorkerBundle({ members: [] })).toThrow(/at least one member/);
    expect(() =>
      createWorkerBundle({ members: [{ name: "Orders", service, mount: "/o" }] }),
    ).toThrow(/not a host label/);
    expect(() =>
      createWorkerBundle({
        members: [
          { name: "orders", service, mount: "/a" },
          { name: "orders", service, mount: "/b" },
        ],
      }),
    ).toThrow(/listed twice/);
    expect(() =>
      createWorkerBundle({
        members: [
          { name: "orders", service, mount: "/a" },
          { name: "billing", service, mount: "/a" },
        ],
      }),
    ).toThrow(/share the mount/);
    expect(() =>
      createWorkerBundle({ members: [{ name: "orders", service, mount: "/a/" }] }),
    ).toThrow(/has the mount/);
    expect(() =>
      createWorkerBundle({
        members: [{ name: "orders", service, mount: "/" }],
        internalDomain: "Bad Domain",
      }),
    ).toThrow(/not a host suffix/);
  });
});

describe("createWorkerBundle: public requests", () => {
  it("routes to the longest mount with the mount stripped, else the fallback or the 404 envelope", async () => {
    const orders = fakeService("orders");
    const refunds = fakeService("refunds");
    const site = fakeService("site");
    const bundle = createWorkerBundle({
      members: [
        { name: "orders", service: orders.service, mount: "/orders" },
        { name: "refunds", service: refunds.service, mount: "/orders/refunds" },
      ],
    });
    const env = { A: "1" };

    const first = await bundle.fetch(new Request("https://app.example/orders/42"), env, context());
    expect(await first.json()).toEqual({ service: "orders", path: "/42" });
    const nested = await bundle.fetch(
      new Request("https://app.example/orders/refunds/7"),
      env,
      context(),
    );
    expect(await nested.json()).toEqual({ service: "refunds", path: "/7" });
    const root = await bundle.fetch(new Request("https://app.example/orders"), env, context());
    expect(await root.json()).toEqual({ service: "orders", path: "/" });
    expect(orders.seen.envs[0]).toBe(env);

    const missing = await bundle.fetch(new Request("https://app.example/ordersx"), env, context());
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ code: "not_found", retryable: false });

    const withFallback = createWorkerBundle({
      members: [{ name: "orders", service: orders.service, mount: "/api/orders" }],
      fallback: (request, fallbackEnv, ctx) => site.service.fetch(request, fallbackEnv, ctx),
    });
    const page = await withFallback.fetch(new Request("https://app.example/about"), env, context());
    expect(await page.json()).toEqual({ service: "site", path: "/about" });
  });

  it("answers its own version route and liveness, and readiness over every member's ready probe", async () => {
    const up = fakeService("orders");
    const down = fakeService("billing", { notReady: true });
    const env = { CF_VERSION_METADATA: { id: "v-1" } };
    const healthy = createWorkerBundle({
      members: [{ name: "orders", service: up.service, mount: "/orders" }],
    });

    const version = await healthy.fetch(
      new Request("https://app.example/-/version"),
      env,
      context(),
    );
    expect(await version.json()).toEqual({ version: "v-1" });
    const alive = await healthy.fetch(new Request("https://app.example/healthz"), env, context());
    expect(await alive.json()).toEqual({ status: "up" });
    const ready = await healthy.fetch(new Request("https://app.example/readyz"), env, context());
    expect(ready.status).toBe(200);
    expect(up.seen.paths).toContain("/readyz");

    const partly = createWorkerBundle({
      members: [
        { name: "orders", service: up.service, mount: "/orders" },
        { name: "billing", service: down.service, mount: "/billing" },
      ],
    });
    const notReady = await partly.fetch(new Request("https://app.example/readyz"), env, context());
    expect(notReady.status).toBe(503);
    // The body names no member: the down names reach the reporter only.
    expect(await notReady.json()).toEqual({ status: "not_ready" });
  });
});

describe("createWorkerBundle: in-process calls", () => {
  it("answers a sibling's internal host in process with the caller's bindings and waitUntil", async () => {
    const outside: string[] = [];
    globalThis.fetch = ((input: RequestInfo | URL) => {
      outside.push(new Request(input).url);
      return Promise.resolve(new Response("outside"));
    }) as typeof globalThis.fetch;
    const orders = fakeService("orders");
    // billing calls orders through the global fetch, as the HTTP client transport does
    const billing: WorkerService = {
      ...fakeService("billing").service,
      async fetch(_request, _env, ctx) {
        ctx.waitUntil(Promise.resolve("billing work"));
        const inner = await fetch("https://orders.stackra.internal/v1/orders/9");
        const outer = await fetch("https://api.example/thing");
        return Response.json({ inner: await inner.json(), outer: await outer.text() });
      },
    };
    const bundle = createWorkerBundle({
      members: [
        { name: "orders", service: orders.service, mount: "/orders" },
        { name: "billing", service: billing, mount: "/billing" },
      ],
    });
    const env = { SHARED: "yes" };
    const ctx = context();

    const answer = await bundle.fetch(new Request("https://app.example/billing/pay"), env, ctx);

    expect(await answer.json()).toEqual({
      inner: { service: "orders", path: "/v1/orders/9" },
      outer: "outside",
    });
    expect(orders.seen.envs[0]).toBe(env);
    expect(outside).toEqual(["https://api.example/thing"]);
    expect(ctx.waited).toHaveLength(1);
  });

  it("refuses an internal host the bundle has no member for", async () => {
    const orders = fakeService("orders");
    createWorkerBundle({
      members: [{ name: "orders", service: orders.service, mount: "/orders" }],
    });

    await expect(fetch("https://ledger.stackra.internal/x")).rejects.toThrow(/names no service/);
  });
});

describe("createWorkerBundle: queues and crons", () => {
  it("routes a batch by exact or per-environment-prefixed name, and retries an unknown queue", async () => {
    const orders = fakeService("orders");
    const billing = fakeService("billing");
    const bundle = createWorkerBundle({
      members: [
        { name: "orders", service: orders.service, mount: "/orders", queues: ["jobs"] },
        { name: "billing", service: billing.service, mount: "/billing", queues: ["billing-jobs"] },
      ],
    });

    await bundle.queue(batchOf("jobs"), {}, context());
    await bundle.queue(batchOf("staging-billing-jobs"), {}, context());
    const unknown = batchOf("nobody");
    await bundle.queue(unknown, {}, context());

    expect(orders.seen.batches).toEqual(["jobs"]);
    expect(billing.seen.batches).toEqual(["staging-billing-jobs"]);
    expect(unknown.retried).toBe(true);
  });

  it("runs a firing on every member that lists it, each step even when one fails, and drops an unknown one", async () => {
    const orders = fakeService("orders", { failCron: true });
    const billing = fakeService("billing");
    const bundle = createWorkerBundle({
      members: [
        { name: "orders", service: orders.service, mount: "/orders", crons: ["* * * * *"] },
        {
          name: "billing",
          service: billing.service,
          mount: "/billing",
          crons: ["* * * * *", "0 3 * * *"],
        },
      ],
    });

    await expect(bundle.scheduled(firing("* * * * *"), {}, context())).rejects.toThrow(
      /orders failed/,
    );
    expect(billing.seen.crons).toEqual(["* * * * *"]);

    await bundle.scheduled(firing("0 3 * * *"), {}, context());
    expect(orders.seen.crons).toEqual(["* * * * *"]);
    expect(billing.seen.crons).toEqual(["* * * * *", "0 3 * * *"]);

    const unknown = firing("5 5 * * *");
    await bundle.scheduled(unknown, {}, context());
    expect(unknown.dropped).toBe(true);
  });
});

/** A POST of `body` to the tick route, with `bearer` when given. */
const post = (body: unknown, bearer?: string): Request =>
  new Request("https://app.example/-/tick", {
    method: "POST",
    headers: bearer === undefined ? {} : { authorization: `Bearer ${bearer}` },
    body: JSON.stringify(body),
  });

describe("createWorkerBundle: the tick route", () => {
  const tick = { route: "/-/tick", secret: "STACKRA_TICK_KEY" };

  it("is off without its secret, and refuses a wrong bearer, a GET and a body without a cron", async () => {
    const orders = fakeService("orders");
    const bundle = createWorkerBundle({
      members: [
        { name: "orders", service: orders.service, mount: "/orders", crons: ["* * * * *"] },
      ],
      tick,
    });

    expect((await bundle.fetch(post({ cron: "* * * * *" }, "k"), {}, context())).status).toBe(404);
    const env = { STACKRA_TICK_KEY: "right-key" };
    expect((await bundle.fetch(post({ cron: "* * * * *" }, "wrong"), env, context())).status).toBe(
      401,
    );
    expect((await bundle.fetch(post({ cron: "* * * * *" }), env, context())).status).toBe(401);
    const get = new Request("https://app.example/-/tick", {
      headers: { authorization: "Bearer right-key" },
    });
    expect((await bundle.fetch(get, env, context())).status).toBe(405);
    expect((await bundle.fetch(post({}, "right-key"), env, context())).status).toBe(400);
    expect(orders.seen.crons).toEqual([]);
  });

  it("runs the firing on the members that list it and answers how many ran", async () => {
    const orders = fakeService("orders");
    const billing = fakeService("billing");
    const bundle = createWorkerBundle({
      members: [
        { name: "orders", service: orders.service, mount: "/orders", crons: ["* * * * *"] },
        { name: "billing", service: billing.service, mount: "/billing", crons: ["* * * * *"] },
      ],
      tick,
    });
    const env = { STACKRA_TICK_KEY: "right-key" };

    const ran = await bundle.fetch(post({ cron: "* * * * *" }, "right-key"), env, context());
    expect(await ran.json()).toEqual({ cron: "* * * * *", ran: 2 });
    expect(orders.seen.crons).toEqual(["* * * * *"]);
    expect(billing.seen.crons).toEqual(["* * * * *"]);

    const none = await bundle.fetch(post({ cron: "0 0 1 1 *" }, "right-key"), env, context());
    expect(none.status).toBe(404);
  });
});
