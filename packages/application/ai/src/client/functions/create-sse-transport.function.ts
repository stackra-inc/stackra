/**
 * Stackra file contract:
 * Purpose: `createSseTransport(options)`, the SSE assistant transport, the fallback when a WebSocket cannot open:
 *          `GET <url>?threadId=&after=` streams the same envelope as server-sent events (`data: <json>`, one message
 *          per event), and each write is one `POST <url>` of a JSON client message (the `hello` with the page context
 *          first). A dropped stream resumes after the last applied `seq` with backoff; an HTTP refusal (401, 403, 404,
 *          or 423) closes it for good (410 starts the thread over); a dropped stream or a `seq` gap resumes after the
 *          backoff; writes are refused unless the stream is open, and a POST that fails arrives as a local `refused`
 *          naming the message, so the widget never waits on a write that was lost. The stream request carries the
 *          minted ticket in a header (never the URL); the `hello` POST follows the server's first event, and every
 *          refusal the server finds after the stream opened arrives as a data `refused` with a close code followed by
 *          the stream's end, which counts exactly as that close code on a socket (4410 starts over); and every
 *          POST names the stream id `ready` gave. CRLF framing is read; an event over the cap is skipped by what its
 *          head shows, and a gap counts as a failed attempt.
 * Boundary: the same `TransportCore` as the socket transport, so ordering, de-duplication and refusals are one rule.
 *           No React, no DOM: `fetch`, `TextDecoder` and the platform timers only. Heartbeats are the server's SSE
 *           comments, which the parser skips.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12, 13 and 14).
 */
import { TransportStatus } from "#client/enums/transport-status.enum";
import { createTransportCore } from "#client/functions/create-transport-core.function";
import { exposeTransport } from "#client/functions/expose-transport.function";
import { nextBackoffDelay } from "#client/functions/next-backoff-delay.function";
import type { AssistantTransport } from "#client/types/assistant-transport.type";
import type { SseTransportOptions } from "#client/types/sse-transport-options.type";
import type { AssistantClientMessage } from "#contracts/wire/assistant-client-message.type";
import { Enum } from "@stackra/contracts";

import { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";

/** The close code a refusal stands for, `undefined` for a refusal that does not close. */
const closeCodeOf = (code: AssistantRefusal): number | undefined =>
  (Enum.meta(AssistantRefusal, code) as { readonly closeCode?: number }).closeCode;

/** HTTP statuses of the stream request that are refusals, to the close code each stands for. */
/** HTTP statuses of a failed write, to the refusal raised for it; any other failure is `write_failed`. */
const WRITE_REFUSALS: Readonly<Record<number, AssistantRefusal>> = {
  401: AssistantRefusal.Unauthenticated,
  403: AssistantRefusal.Forbidden,
  409: AssistantRefusal.Busy,
  429: AssistantRefusal.RateLimited,
};

/** The message a write answers: its `clientId`, decision token or ask id. */
const refOf = (message: Exclude<AssistantClientMessage, { type: "hello" }>): string | undefined =>
  message.type === "send"
    ? message.clientId
    : message.type === "decide"
      ? message.token
      : message.type === "reply"
        ? message.askId
        : undefined;

/** Reads one SSE event's data lines. */
const dataOf = (event: string): string =>
  event
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n");

const REFUSALS: Readonly<Record<number, number>> = {
  401: 4401,
  403: 4403,
  404: 4404,
  410: 4410,
  423: 4423,
};

/**
 * An SSE transport.
 *
 * @throws TypeError when no fetch is given and the platform has none.
 * @example
 * const transport = createSseTransport({ url: "https://app.example.com/assistant/sse" });
 */
export function createSseTransport(options: SseTransportOptions): AssistantTransport {
  const request = options.fetch ?? globalThis.fetch;
  if (typeof request !== "function")
    throw new TypeError("createSseTransport: no fetch on this platform");
  const core = createTransportCore(options.after);
  let stream: AbortController | null = null;
  let attempt = 0;
  let isClosed = false;
  let isOnline = true;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const detach = (): void => {
    clearTimeout(retryTimer);
    stream?.abort();
    stream = null;
  };

  const scheduleRetry = (): void => {
    if (isClosed || !isOnline) return;
    core.setStatus(TransportStatus.Reconnecting);
    retryTimer = setTimeout(() => void open(), nextBackoffDelay(attempt, options.random));
    attempt += 1;
  };

  const post = (frame: string): Promise<Response> =>
    request(options.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(core.streamId === undefined ? {} : { "x-assistant-stream": core.streamId }),
      },
      body: frame,
      credentials: "include",
    });

  /** Mints a ticket within the timeout; a mint that fails or outlasts it throws, and the attempt counts as failed. */
  const mint = async (): Promise<string | undefined> => {
    if (options.ticket === undefined) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        Promise.resolve(options.ticket()),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error("mint timeout")),
            options.ticketTimeout ?? 10_000,
          );
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  };

  async function open(): Promise<void> {
    if (isClosed || !isOnline) return;
    detach();
    const controller = new AbortController();
    stream = controller;
    core.streamId = undefined;
    const query = new URLSearchParams({
      threadId: core.hello.threadId ?? "",
      after: String(core.lastSeq),
    });
    let isGap = false;
    let hasOpened = false;
    // A closing refusal sent as data (found after the stream opened): the stream's end then means that close code.
    let closing: number | undefined;
    const unsubscribe = core.subscribe((message) => {
      if (message.type === "refused") closing = closeCodeOf(message.code) ?? closing;
    });
    try {
      const ticket = await mint();
      const response = await request(`${options.url}?${query.toString()}`, {
        headers: {
          accept: "text/event-stream",
          ...(ticket === undefined ? {} : { "x-assistant-ticket": ticket }),
        },
        credentials: "include",
        signal: controller.signal,
      });
      const refusal = REFUSALS[response.status];
      if (refusal !== undefined) {
        if (stream === controller && core.isRefusalClose(refusal)) return;
        throw new Error(`stream ${response.status}`);
      }
      if (!response.ok || response.body === null) throw new Error(`stream ${response.status}`);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const cap = 2 * ASSISTANT_WIRE_LIMITS.frameBytes;
      let buffer = "";
      let oversized: string | undefined;
      for (;;) {
        const { done, value } = await reader.read();
        if (done || stream !== controller) break;
        buffer = (buffer + decoder.decode(value, { stream: true })).replaceAll("\r\n", "\n");
        if (oversized !== undefined) {
          const end = buffer.indexOf("\n\n");
          if (end < 0) {
            buffer = "";
            continue;
          }
          if (core.skipUnreadable(oversized) === "gap") isGap = true;
          oversized = undefined;
          buffer = buffer.slice(end + 2);
        }
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        if (buffer.length > cap) {
          oversized = dataOf(buffer.slice(0, 8192));
          buffer = "";
        }
        for (const event of events) {
          const data = dataOf(event);
          const verdict = data === "" ? "dropped" : core.receive(data);
          if (verdict === "applied" || verdict === "skipped") attempt = 0;
          if (verdict === "gap") isGap = true;
          if (!hasOpened && verdict !== "dropped") {
            const hello = await post(core.helloFrame());
            if (!hello.ok) throw new Error(`hello ${hello.status}`);
            hasOpened = true;
            core.attempt("opened");
            core.setStatus(TransportStatus.Open);
          }
        }
        if (isGap) break;
      }
    } catch {
      // A network error, a failed mint or an abort; an abort by `detach` has already moved on.
    } finally {
      unsubscribe();
    }
    if (stream !== controller || isClosed) return;
    stream = null;
    if (closing !== undefined) {
      // The same rule as a socket's close code: 4410 starts the thread over at once, others close for good.
      if (core.isRefusalClose(closing)) return;
      if (closing === 4410) {
        attempt = 0;
        void open();
        return;
      }
    }
    if (!hasOpened || isGap) core.attempt("failed");
    scheduleRetry();
  }

  const unsubscribeConnectivity = options.connectivity?.subscribe((online) => {
    isOnline = online;
    if (isClosed) return;
    if (!online) {
      detach();
      core.setStatus(TransportStatus.Offline);
    } else if (stream === null) {
      attempt = 0;
      void open();
    }
  });

  return exposeTransport(core, {
    isClosed: () => isClosed,
    open: () => void open(),
    write: (frame, message) => {
      const ref = refOf(message);
      void post(frame).then(
        (response) => {
          if (!response.ok)
            core.refuseLocally(
              WRITE_REFUSALS[response.status] ?? AssistantRefusal.WriteFailed,
              ref,
            );
        },
        () => core.refuseLocally(AssistantRefusal.WriteFailed, ref),
      );
      return true;
    },
    shut: () => {
      isClosed = true;
      unsubscribeConnectivity?.();
      detach();
    },
  });
}
