/**
 * Stackra file contract:
 * Purpose: `createSocketTransport(options)`, the WebSocket assistant transport: it opens the socket on `connect`,
 *          sends `hello` with the last applied `seq` on every open, delivers server messages in order without
 *          duplicates, pings every 15 seconds and drops a socket silent for 50, reconnects with backoff (half a second
 *          doubling to 30 seconds, reset only once a message applies) and resumes after the last `seq`, heals a `seq` gap
 *          by resuming after the backoff, reports each failed attempt (the fallback counts them), starts the thread
 *          over on 4410, never retries after another refusal close (1008, 4400 to 4499), and refuses every write while
 *          not open. Authentication: the session cookie, a single-use `ticket` sent in `hello`, or subprotocols; a
 *          token in the URL is the last resort, since proxies log URLs.
 * Boundary: rewritten from Agentic's `connectSession` (ADR 0538 decision 40) to the kit's envelope: one `seq` per
 *           thread, not per run, and no outgoing queue, so a write made offline is refused, never sent late. Not built
 *           on `@stackra/realtime` (decision 13). No React, no DOM: the WebSocket constructor and the online report
 *           are injected, and the timers are the platform's own.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12, 13, 14 and 40, and the Enforcement of 1.7).
 */
import { TRANSPORT_TIMING } from "#client/constants/transport-timing.constant";
import { TransportStatus } from "#client/enums/transport-status.enum";
import { createTransportCore } from "#client/functions/create-transport-core.function";
import { exposeTransport } from "#client/functions/expose-transport.function";
import { nextBackoffDelay } from "#client/functions/next-backoff-delay.function";
import type { AssistantTransport } from "#client/types/assistant-transport.type";
import type { SocketLike } from "#client/types/socket-like.type";
import type { SocketTransportOptions } from "#client/types/socket-transport-options.type";

/** The close code the transport uses when it drops a socket itself (silence, a gap, a failed mint). */
const RESYNC = 4000;

/** How long a ticket mint may take before the attempt counts as failed, in milliseconds. */
const TICKET_TIMEOUT = 10_000;

/**
 * A WebSocket transport.
 *
 * @throws TypeError when no WebSocket constructor is given and the platform has none.
 * @example
 * const transport = createSocketTransport({ url: "wss://app.example.com/assistant" });
 * transport.connect({ threadId: null, pageContext });
 */
export function createSocketTransport(options: SocketTransportOptions): AssistantTransport {
  const Socket =
    options.WebSocket ??
    (globalThis as { WebSocket?: new (url: string, protocols?: string | string[]) => SocketLike })
      .WebSocket;
  if (Socket === undefined)
    throw new TypeError("createSocketTransport: no WebSocket on this platform");
  const heartbeat = options.heartbeat ?? TRANSPORT_TIMING.heartbeat;
  const silence = options.silence ?? TRANSPORT_TIMING.silence;
  const core = createTransportCore(options.after);
  let socket: SocketLike | null = null;
  let attempt = 0;
  let hasRetriedTicket = false;
  let isClosed = false;
  let isOnline = true;
  let heardAt = 0;
  let pingTimer: ReturnType<typeof setInterval> | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const stopTimers = (): void => {
    clearInterval(pingTimer);
    clearTimeout(retryTimer);
    pingTimer = undefined;
    retryTimer = undefined;
  };

  /** Drops the current socket; its handlers see it is no longer current and do nothing, so nothing retries. */
  const detach = (code: number): void => {
    const old = socket;
    socket = null;
    stopTimers();
    old?.close(code);
  };

  const scheduleRetry = (): void => {
    if (isClosed || !isOnline) return;
    core.setStatus(TransportStatus.Reconnecting);
    clearTimeout(retryTimer);
    retryTimer = setTimeout(open, nextBackoffDelay(attempt, options.random));
    attempt += 1;
  };

  /** Drops the socket and opens a new one after the backoff, resuming after the last applied `seq`. */
  const resync = (): void => {
    detach(RESYNC);
    scheduleRetry();
  };

  function open(): void {
    if (isClosed || !isOnline) return;
    stopTimers();
    let opened: SocketLike;
    try {
      opened = new (Socket as new (url: string, protocols?: string | string[]) => SocketLike)(
        options.url,
        options.protocols,
      );
    } catch {
      core.attempt("failed");
      scheduleRetry();
      return;
    }
    socket = opened;
    heardAt = Date.now();
    let hasOpened = false;
    opened.addEventListener("open", () => {
      if (socket !== opened) return;
      hasOpened = true;
      const greet = (ticket?: string): void => {
        if (socket !== opened) return;
        heardAt = Date.now();
        opened.send(core.helloFrame(ticket));
        core.attempt("opened");
        core.setStatus(TransportStatus.Open);
        pingTimer = setInterval(() => {
          if (Date.now() - heardAt > silence) resync();
          else if (opened.readyState === 1) opened.send(JSON.stringify({ type: "ping" }));
        }, heartbeat);
      };
      const minted = options.ticket?.();
      if (minted === undefined) {
        greet();
        return;
      }
      const failMint = (): void => {
        if (socket !== opened) return;
        core.attempt("failed");
        resync();
      };
      const timer = setTimeout(failMint, options.ticketTimeout ?? TICKET_TIMEOUT);
      void Promise.resolve(minted).then(
        (ticket) => {
          clearTimeout(timer);
          greet(ticket);
        },
        () => {
          clearTimeout(timer);
          failMint();
        },
      );
    });
    opened.addEventListener("message", (event) => {
      if (socket !== opened) return;
      heardAt = Date.now();
      const verdict = core.receive(event.data);
      if (verdict === "applied" || verdict === "skipped") {
        attempt = 0;
        hasRetriedTicket = false;
      } else if (verdict === "gap") {
        core.attempt("failed");
        resync();
      }
    });
    opened.addEventListener("close", (event) => {
      if (socket !== opened) return;
      socket = null;
      stopTimers();
      if (!hasOpened) core.attempt("failed");
      if (isClosed) return;
      if (event.code === 4401 && options.ticket !== undefined && !hasRetriedTicket) {
        hasRetriedTicket = true;
        core.attempt("failed");
        scheduleRetry();
        return;
      }
      if (core.isRefusalClose(event.code ?? 1006)) return;
      scheduleRetry();
    });
  }

  const unsubscribeConnectivity = options.connectivity?.subscribe((online) => {
    isOnline = online;
    if (isClosed) return;
    if (!online) {
      detach(1000);
      core.setStatus(TransportStatus.Offline);
    } else if (socket === null) {
      attempt = 0;
      open();
    }
  });

  return exposeTransport(core, {
    isClosed: () => isClosed,
    open: () => {
      detach(1000);
      open();
    },
    write: (frame) => {
      if (socket?.readyState !== 1) return false;
      socket.send(frame);
      return true;
    },
    shut: () => {
      isClosed = true;
      unsubscribeConnectivity?.();
      detach(1000);
    },
  });
}
