/**
 * Stackra file contract:
 * Purpose: tests of `createFallbackTransport`, WebSocket first and SSE as the fallback: a primary that fails twice
 *          without opening hands over to the fallback, which resumes after the last applied `seq` and shows no
 *          duplicate; a primary that opened and then drops is left to reconnect itself; writes go to the active
 *          transport.
 * Boundary: test only; two scripted transports stand in for the socket and SSE ones.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 13, and the Enforcement of 1.7).
 */
import { describe, expect, it } from "@stackra/testing";

import { TransportStatus } from "#client/enums/transport-status.enum";
import { createFallbackTransport } from "#client/functions/create-fallback-transport.function";
import { createTransportCore } from "#client/functions/create-transport-core.function";
import type { AssistantTransport } from "#client/types/assistant-transport.type";

/** A scripted transport: the test sets its status and feeds it frames. */
function scripted(after = 0) {
  const core = createTransportCore(after);
  const writes: unknown[] = [];
  const transport: AssistantTransport & {
    readonly feed: (seq: number) => void;
    readonly set: (status: TransportStatus) => void;
  } = {
    get status() {
      return core.status;
    },
    get lastSeq() {
      return core.lastSeq;
    },
    get refusal() {
      return core.refusal;
    },
    connect: (hello) => void (core.hello = hello),
    setPageContext: core.setPageContext,
    send: (message) => (core.status === TransportStatus.Open ? writes.push(message) > 0 : false),
    subscribe: core.subscribe,
    onStatus: core.onStatus,
    close: () => core.setStatus(TransportStatus.Closed),
    feed: (seq) =>
      void core.receive(
        JSON.stringify({
          type: "state",
          seq,
          state: { runId: "run_1", status: "running", decisions: [] },
        }),
      ),
    set: (status) => core.setStatus(status),
  };
  return { transport, writes, after };
}

describe("createFallbackTransport", () => {
  it("falls back after two failures without opening, resuming after the last seq", () => {
    const primary = scripted();
    let fallback: ReturnType<typeof scripted> | undefined;
    const transport = createFallbackTransport(
      () => primary.transport,
      (after) => (fallback = scripted(after)).transport,
    );
    const delivered: number[] = [];
    transport.subscribe((message) => "seq" in message && delivered.push(message.seq));
    transport.connect({ threadId: "thr_1" });
    primary.transport.set(TransportStatus.Reconnecting);
    expect(fallback).toBeUndefined();
    primary.transport.set(TransportStatus.Connecting);
    primary.transport.set(TransportStatus.Reconnecting);
    expect(primary.transport.status).toBe("closed");
    expect(fallback?.after).toBe(0);
    fallback?.transport.set(TransportStatus.Open);
    fallback?.transport.feed(1);
    fallback?.transport.feed(2);
    expect(delivered).toEqual([1, 2]);
    expect(transport.send({ type: "stop" })).toBe(true);
    expect(fallback?.writes).toEqual([{ type: "stop" }]);
  });

  it("drops a replayed duplicate across the hand-over", () => {
    const primary = scripted();
    let fallback: ReturnType<typeof scripted> | undefined;
    const transport = createFallbackTransport(
      () => primary.transport,
      (after) => (fallback = scripted(after)).transport,
      1,
    );
    const delivered: number[] = [];
    transport.subscribe((message) => "seq" in message && delivered.push(message.seq));
    primary.transport.feed(1);
    primary.transport.set(TransportStatus.Reconnecting);
    expect(fallback?.after).toBe(1);
    fallback?.transport.feed(2);
    expect(delivered).toEqual([1, 2]);
  });

  it("leaves a primary that once opened to reconnect itself", () => {
    const primary = scripted();
    let isFallback = false;
    const transport = createFallbackTransport(
      () => primary.transport,
      () => {
        isFallback = true;
        return scripted().transport;
      },
    );
    const statuses: string[] = [];
    transport.onStatus((status) => statuses.push(status));
    primary.transport.set(TransportStatus.Open);
    for (let drop = 0; drop < 5; drop += 1) {
      primary.transport.set(TransportStatus.Reconnecting);
      primary.transport.set(TransportStatus.Open);
    }
    expect(isFallback).toBe(false);
    expect(statuses.at(-1)).toBe("open");
  });
});
