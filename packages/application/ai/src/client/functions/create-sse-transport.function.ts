/**
 * Stackra file contract:
 * Purpose: `createSseTransport(options)`, the SSE assistant transport, the fallback when a WebSocket cannot open:
 *          `GET <url>?threadId=&after=` streams the same envelope as server-sent events (`data: <json>`, one message
 *          per event), and each write is one `POST <url>` of a JSON client message (the `hello` with the page context
 *          first). A dropped stream resumes after the last applied `seq` with backoff; an HTTP refusal (401, 403, 404,
 *          410 or 423) closes it for good; writes are refused unless the stream is open.
 * Boundary: the same `TransportCore` as the socket transport, so ordering, de-duplication and refusals are one rule.
 *           No React, no DOM: `fetch`, `TextDecoder` and the platform timers only. Heartbeats are the server's SSE
 *           comments, which the parser skips.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12, 13 and 14).
 */
import { TransportStatus } from "#client/enums/transport-status.enum";
import { createTransportCore } from "#client/functions/create-transport-core.function";
import { nextBackoffDelay } from "#client/functions/next-backoff-delay.function";
import type { AssistantTransport } from "#client/types/assistant-transport.type";
import type { SseTransportOptions } from "#client/types/sse-transport-options.type";

/** HTTP statuses of the stream request that are refusals, to the close code each stands for. */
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
      headers: { "content-type": "application/json" },
      body: frame,
      credentials: "include",
    });

  async function open(): Promise<void> {
    if (isClosed || !isOnline) return;
    detach();
    const controller = new AbortController();
    stream = controller;
    const query = new URLSearchParams({
      threadId: core.hello.threadId ?? "",
      after: String(core.lastSeq),
    });
    let isGap = false;
    try {
      const response = await request(`${options.url}?${query.toString()}`, {
        headers: { accept: "text/event-stream" },
        credentials: "include",
        signal: controller.signal,
      });
      const refusal = REFUSALS[response.status];
      if (refusal !== undefined) {
        if (stream === controller) core.isRefusalClose(refusal);
        return;
      }
      if (!response.ok || response.body === null) throw new Error(`stream ${response.status}`);
      await post(core.helloFrame());
      attempt = 0;
      core.setStatus(TransportStatus.Open);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done || stream !== controller) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const event of events) {
          const data = event
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trimStart())
            .join("\n");
          if (data !== "" && core.receive(data) === "gap") isGap = true;
        }
        if (isGap) break;
      }
    } catch {
      // A network error or an abort; an abort by `detach` has already moved on.
    }
    if (stream !== controller || isClosed) return;
    stream = null;
    if (isGap) void open();
    else scheduleRetry();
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

  return {
    get status() {
      return core.status;
    },
    get lastSeq() {
      return core.lastSeq;
    },
    get refusal() {
      return core.refusal;
    },
    connect(hello) {
      if (isClosed) return;
      core.hello = hello;
      core.setStatus(core.lastSeq > 0 ? TransportStatus.Reconnecting : TransportStatus.Connecting);
      void open();
    },
    setPageContext: core.setPageContext,
    send(message) {
      const frame = core.frame(message);
      if (core.status !== TransportStatus.Open) return false;
      void post(frame).catch(() => undefined);
      return true;
    },
    subscribe: core.subscribe,
    onStatus: core.onStatus,
    close() {
      if (isClosed) return;
      isClosed = true;
      unsubscribeConnectivity?.();
      detach();
      core.setStatus(TransportStatus.Closed);
      core.clear();
    },
  };
}
