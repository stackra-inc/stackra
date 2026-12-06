/**
 * Stackra file contract:
 * Purpose: test fixture: an in-memory stand-in for the Workers WebSocket upgrade primitives (`FakeSocket`,
 *          `fakeOpenSocketPair` and `fakeUpgradeResponse`, the replacements of `#worker/functions/open-socket-pair
 *          .function` and `#worker/functions/upgrade-response.function` a test installs with `vi.mock`), so the room
 *          object, the router and the driver run in Node, whose `Response` refuses status 101.
 * Boundary: test only. One `FakeSocket` stands for both ends of a pair: what the server sends is what the client
 *           received (`frames()`), and a test plays the client by calling the object's `webSocketMessage` and
 *           `webSocketClose` with it. Attachments are structured-cloned, as the runtime keeps them. An upgrade answer is
 *           a 204 (with the real answer's headers) the fixture remembers, so `socketOf(response)` finds its client.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4).
 */
import type { HibernatableWebSocket } from "#worker/types/hibernatable-web-socket.type";

/** Both ends of one fake WebSocket. */
export class FakeSocket implements HibernatableWebSocket {
  /** 1 open, 2 closing, 3 closed. */
  readyState = 1;

  /** Text frames the server sent, in order: what the client received. */
  readonly sent: string[] = [];

  /** The server's close, once it closed. */
  closed: { readonly code: number; readonly reason: string } | undefined;

  /** Whether it was accepted outside hibernation (a refused connect). */
  accepted = false;

  /** The attachment, kept as a structured clone. */
  private attachment: unknown = null;

  /** Sends one frame; throws once closed, as a closed socket does. */
  send = (message: string): void => {
    if (this.readyState !== 1) throw new TypeError("WebSocket is closed");
    this.sent.push(message);
  };

  /** Closes with `code` and `reason`; a second close throws. */
  close = (code?: number, reason?: string): void => {
    if (this.readyState === 3) throw new TypeError("WebSocket is already closed");
    this.readyState = 3;
    this.closed = { code: code ?? 1000, reason: reason ?? "" };
  };

  /** Accepts it outside hibernation. */
  accept = (): void => {
    this.accepted = true;
  };

  /** Keeps a structured clone of `value`. */
  serializeAttachment = (value: unknown): void => {
    this.attachment = structuredClone(value);
  };

  /** A structured clone of the kept value. */
  deserializeAttachment = (): unknown => structuredClone(this.attachment);

  /** The frames the client received, decoded. */
  frames(): unknown[] {
    return this.sent.map((text) => JSON.parse(text) as unknown);
  }
}

/** The upgrade answers and their client sockets. */
const upgrades = new WeakMap<Response, FakeSocket>();

/** The client socket an upgrade answer handed over. */
export function socketOf(response: Response | undefined): FakeSocket {
  const socket = response === undefined ? undefined : upgrades.get(response);
  if (socket === undefined) throw new TypeError("not an upgrade answer");
  return socket;
}

/** The fake `openSocketPair`: one `FakeSocket` stands for both ends. */
export function fakeOpenSocketPair(): { client: FakeSocket; server: FakeSocket } {
  const socket = new FakeSocket();
  return { client: socket, server: socket };
}

/** The fake `upgradeResponse`: a 204 with the answer's headers, remembered with its client socket. */
export function fakeUpgradeResponse(client: unknown, headers?: HeadersInit): Response {
  const init = headers === undefined ? { status: 204 } : { status: 204, headers };
  const response = new Response(null, init);
  upgrades.set(response, client as FakeSocket);
  return response;
}
