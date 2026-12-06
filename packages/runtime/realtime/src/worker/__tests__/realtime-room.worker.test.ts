/**
 * Stackra file contract:
 * Purpose: the `worker` tier test of the realtime lane: on real workerd through Miniflare, a client opens a WebSocket
 *          to `/realtime` with a sealed token, a broadcast published through the `durable_object` driver reaches it
 *          (and `publish` counts it), a reused token is closed with 4401, and after the client closes a broadcast
 *          reaches no one. It proves the real `WebSocketPair`, the hibernation API, Durable Object storage and
 *          `node:crypto` under `nodejs_compat`, none of which the unit tier's fakes can.
 * Boundary: test only. It runs when the `worker` tier harness bundles `fixtures/realtime-worker.fixture.ts` and sets
 *           `STACKRA_WORKER_TEST_REALTIME_SCRIPT` to the bundle's path; otherwise (the unit tier, a Mac) it is skipped.
 *           Miniflare is loaded by name at run time, so this package takes no dependency on it before the owner adds
 *           it to `catalog:deploy` (ADR 0542 consequences). The Miniflare calls are those of its 3.x and 4.x API
 *           (`dispatchFetch`, `Response.webSocket`, `dispose`); confirm them against the catalogued 5.x alpha.
 * Runtime: node (vitest, `worker` tier)
 * Governing contract: ADR 0022; ADR 0542 (decisions 4, 10 and 11).
 */
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";

/** The bundled fixture Worker, set by the `worker` tier harness. */
const SCRIPT = process.env["STACKRA_WORKER_TEST_REALTIME_SCRIPT"];

/** The subset of a Miniflare instance this test uses. */
interface MiniflareLike {
  dispatchFetch: (
    url: string,
    init?: RequestInit,
  ) => Promise<Response & { webSocket?: WebSocketLike | null }>;
  dispose: () => Promise<void>;
}

/** The subset of a client WebSocket this test uses. */
interface WebSocketLike {
  accept: () => void;
  close: (code?: number, reason?: string) => void;
  addEventListener: ((type: "message", listener: (event: { data: unknown }) => void) => void) &
    ((type: "close", listener: (event: { code: number; reason: string }) => void) => void);
}

/** Waits `ms` milliseconds. */
function pause(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Waits until `check` holds or two seconds pass. */
async function until(check: () => boolean): Promise<void> {
  const deadline = Date.now() + 2000;
  while (!check() && Date.now() < deadline) await pause(10);
}

describe.skipIf(SCRIPT === undefined)("realtime on workerd (worker tier)", () => {
  let mf: MiniflareLike;

  beforeAll(async () => {
    const specifier = "miniflare";
    const { Miniflare } = (await import(specifier)) as {
      Miniflare: new (options: Record<string, unknown>) => MiniflareLike;
    };
    mf = new Miniflare({
      modules: true,
      scriptPath: SCRIPT,
      compatibilityDate: "2026-10-01",
      compatibilityFlags: ["nodejs_compat"],
      durableObjects: { REALTIME_ROOMS: "RealtimeRoomObject" },
      bindings: { REALTIME_TOKEN_KEY: "worker-tier-key-of-32-characters!" },
    });
  });

  afterAll(async () => {
    await mf?.dispose();
  });

  /** A sealed token for `usr_a` in `ten_1`. */
  async function token(): Promise<string> {
    const response = await mf.dispatchFetch("http://realtime.test/issue", {
      method: "POST",
      body: JSON.stringify({ principalId: "usr_a", scopeId: "ten_1" }),
    });
    return ((await response.json()) as { token: string }).token;
  }

  /** Publishes a paid-order refresh to `ten_1` and answers the count. */
  async function publish(): Promise<number> {
    const response = await mf.dispatchFetch("http://realtime.test/publish", {
      method: "POST",
      body: JSON.stringify({
        permission: "orders.order.read",
        message: { channel: "tenant.ten_1.orders", name: "orders.order.paid.v1", id: "evt_1" },
      }),
    });
    return ((await response.json()) as { reached: number }).reached;
  }

  /** Opens a client socket with `value`. */
  async function connect(value: string) {
    const response = await mf.dispatchFetch(
      `http://realtime.test/realtime?token=${encodeURIComponent(value)}`,
      {
        headers: { upgrade: "websocket" },
      },
    );
    expect(response.status).toBe(101);
    const socket = response.webSocket as WebSocketLike;
    const received: unknown[] = [];
    let closed: { code: number; reason: string } | undefined;
    socket.addEventListener("message", (event) => received.push(JSON.parse(String(event.data))));
    socket.addEventListener("close", (event) => {
      closed = { code: event.code, reason: event.reason };
    });
    socket.accept();
    return { socket, received, closed: () => closed };
  }

  it("connects, receives a broadcast, refuses a reused token and stops after a close", async () => {
    const value = await token();
    const client = await connect(value);
    expect(await publish()).toBe(1);
    await until(() => client.received.length === 1);
    expect(client.received).toEqual([
      { channel: "tenant.ten_1.orders", name: "orders.order.paid.v1", id: "evt_1" },
    ]);
    const reused = await connect(value);
    await until(() => reused.closed() !== undefined);
    expect(reused.closed()).toEqual({ code: 4401, reason: "unauthorised" });
    client.socket.close(1000, "done");
    await pause(50);
    expect(await publish()).toBe(0);
  });
});
