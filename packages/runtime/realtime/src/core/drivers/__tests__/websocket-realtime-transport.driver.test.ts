/**
 * Stackra file contract:
 * Purpose: unit tests of the `websocket` `RealtimeTransport`: a driver of the port that opens a socket on the
 *          realtime URL, reports open, decoded messages and a far-side close, drops malformed frames, reports nothing
 *          on a caller's close, and falls back to the event stream (same token, `refresh` events only) when the socket
 *          closes unopened, reporting `onClose` when the stream ends or is refused, or when the server does not answer
 *          within the configured `streamTimeout`.
 * Boundary: test only; the global `WebSocket` and `fetch` are stubbed with small stand-ins (`fetch` receives one
 *           `Request`, as `outboundFetch` passes it), and fake timers stand in for the wait of the timeout test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0225 (decision 1: WebSocket with an SSE fallback); ADR 0260 (amendment
 *                     2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { kindOf } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RealtimeConfig } from "#config/realtime.config";
import { RealtimeTransport } from "#contracts/ports/realtime-transport.port";
import { WebsocketRealtimeTransportDriver } from "#core/drivers/websocket-realtime-transport.driver";

/** The driver over the default configuration, or over `values`. */
const driverOf = (values: Record<string, unknown> = {}): WebsocketRealtimeTransportDriver =>
  new WebsocketRealtimeTransportDriver(buildConfig(RealtimeConfig, { values }));

const TARGET = { origin: "https://api.acme.example", token: "t1" };

const PAID = { channel: "tenant.ten_1.orders", name: "orders.order.paid.v1", id: "evt_1" };

/** A stand-in socket the test drives from the server side. */
class FakeSocket extends EventTarget {
  static readonly opened: FakeSocket[] = [];

  readonly url: string;

  closed = false;

  constructor(url: string) {
    super();
    this.url = url;
    FakeSocket.opened.push(this);
  }

  close(): void {
    this.closed = true;
  }

  /** The server accepted the upgrade. */
  accept(): void {
    this.dispatchEvent(new Event("open"));
  }

  /** The server sent `data`. */
  receive(data: unknown): void {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }

  /** The socket went down. */
  lose(): void {
    this.dispatchEvent(new Event("close"));
  }
}

/** Handlers that record their calls. */
const handlers = () => ({ onOpen: vi.fn(), onMessage: vi.fn(), onClose: vi.fn() });

/** Lets queued promise callbacks run: a macrotask, as a stream read takes more microtask hops than a fixed count. */
async function settle(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/** An event-stream response whose body a test writes. */
function streamResponse() {
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
  const body = new ReadableStream<Uint8Array>({ start: (c) => (controller = c) });
  const encoder = new TextEncoder();
  return {
    response: new Response(body, { headers: { "content-type": "text/event-stream" } }),
    write: (text: string) => controller?.enqueue(encoder.encode(text)),
    end: () => controller?.close(),
  };
}

beforeEach(() => {
  FakeSocket.opened.length = 0;
  vi.stubGlobal("WebSocket", FakeSocket);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("WebsocketRealtimeTransportDriver", () => {
  it("is a driver of RealtimeTransport", () => {
    expect(driverOf()).toBeInstanceOf(RealtimeTransport);
    expect(kindOf(WebsocketRealtimeTransportDriver)).toEqual({
      kind: "driver",
      options: { port: RealtimeTransport },
    });
  });

  it("opens a socket and reports open, messages and a far-side close", () => {
    const reported = handlers();
    driverOf().open(TARGET, reported);
    const [socket] = FakeSocket.opened;
    expect(socket?.url).toBe("wss://api.acme.example/realtime?token=t1");
    socket?.accept();
    socket?.receive(JSON.stringify(PAID));
    socket?.receive("not json");
    socket?.receive(new ArrayBuffer(4));
    socket?.lose();
    socket?.lose();
    expect(reported.onOpen).toHaveBeenCalledOnce();
    expect(reported.onMessage).toHaveBeenCalledExactlyOnceWith(PAID);
    expect(reported.onClose).toHaveBeenCalledOnce();
  });

  it("reports nothing after the caller closes", () => {
    const reported = handlers();
    const link = driverOf().open(TARGET, reported);
    const [socket] = FakeSocket.opened;
    socket?.accept();
    link.close();
    socket?.receive(JSON.stringify(PAID));
    socket?.lose();
    expect(socket?.closed).toBe(true);
    expect(reported.onMessage).not.toHaveBeenCalled();
    expect(reported.onClose).not.toHaveBeenCalled();
  });

  it("falls back to the event stream when the socket closes unopened", async () => {
    const stream = streamResponse();
    const fetch = vi.fn((_request: Request) => Promise.resolve(stream.response));
    vi.stubGlobal("fetch", fetch);
    const reported = handlers();
    driverOf().open(TARGET, reported);
    FakeSocket.opened[0]?.lose();
    await settle();
    // outboundFetch hands the platform one Request.
    const request = (fetch.mock.calls as unknown as [Request][])[0]?.[0];
    expect(request?.url).toBe("https://api.acme.example/realtime?token=t1");
    expect(request?.headers.get("accept")).toBe("text/event-stream");
    expect(reported.onOpen).toHaveBeenCalledOnce();
    stream.write(": open\n\n");
    stream.write(`event: ping\ndata: {}\n\n`);
    stream.write(`id: evt_1\nevent: refresh\ndata: ${JSON.stringify(PAID)}\n\n`);
    await settle();
    expect(reported.onMessage).toHaveBeenCalledExactlyOnceWith(PAID);
    expect(reported.onClose).not.toHaveBeenCalled();
    stream.end();
    await settle();
    expect(reported.onClose).toHaveBeenCalledOnce();
  });

  it("reports onClose when the fallback is refused", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response(null, { status: 401 })));
    const reported = handlers();
    driverOf().open(TARGET, reported);
    FakeSocket.opened[0]?.lose();
    await settle();
    expect(reported.onOpen).not.toHaveBeenCalled();
    expect(reported.onClose).toHaveBeenCalledOnce();
  });

  it("aborts the fallback stream when the caller closes", async () => {
    let signal: AbortSignal | undefined;
    vi.stubGlobal("fetch", (request: Request) => {
      signal = request.signal;
      return new Promise<Response>(() => {});
    });
    const reported = handlers();
    const link = driverOf().open(TARGET, reported);
    FakeSocket.opened[0]?.lose();
    await settle();
    link.close();
    expect(signal?.aborted).toBe(true);
    expect(reported.onClose).not.toHaveBeenCalled();
  });
  it("gives up on a hanging fallback at exactly streamTimeout and reports onClose", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal(
        "fetch",
        (request: Request) =>
          new Promise<Response>((_resolve, reject) => {
            request.signal.addEventListener(
              "abort",
              () => reject(new DOMException("The operation was aborted.", "AbortError")),
              { once: true },
            );
          }),
      );
      const reported = handlers();
      driverOf({ streamTimeout: Duration.seconds(6) }).open(TARGET, reported);
      FakeSocket.opened[0]?.lose();
      await vi.advanceTimersByTimeAsync(5999);
      expect(reported.onClose).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(reported.onClose).toHaveBeenCalledOnce();
      expect(reported.onOpen).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
