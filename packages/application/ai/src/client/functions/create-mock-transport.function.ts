/**
 * Stackra file contract:
 * Purpose: `createMockTransport(options)`, an in-memory assistant transport and server in one, for tests, demos and
 *          products building against the kit before a server exists: each client message is answered by
 *          `options.respond`; every chunk and run state is stored with the thread's next `seq` and delivered through
 *          the same `TransportCore` as the real transports; `drop()` cuts the connection (outputs keep being stored)
 *          and the reconnect replays after the last applied `seq`; `refuse(code)` ends it with a refusal.
 * Boundary: no network, no timer beyond the delay between outputs. It behaves as the server must (ADR 0538 decision
 *           12: store per thread, replay after `seq`, `refused` and `pong` never stored), and `overReplay` re-sends a
 *           few stored messages on reconnect to prove the client drops duplicates. Not for production use.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12, 13 and 39).
 */
import { Enum } from "@stackra/contracts";

import { TransportStatus } from "#client/enums/transport-status.enum";
import { createTransportCore } from "#client/functions/create-transport-core.function";
import type { AssistantTransport } from "#client/types/assistant-transport.type";
import type { MockTransport } from "#client/types/mock-transport.type";
import type { MockTransportOptions } from "#client/types/mock-transport-options.type";
import { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import type { AssistantEnvelope } from "#contracts/wire/assistant-envelope.type";

/**
 * A mock transport.
 *
 * @example
 * const transport = createMockTransport({
 *   respond: () => [{ chunk: { type: "start" } }, { chunk: { type: "text-start", id: "t" } }, { chunk: { type: "finish" } }],
 * });
 */
export function createMockTransport(options: MockTransportOptions): MockTransport {
  const core = createTransportCore();
  const log: AssistantEnvelope[] = [];
  const delay = options.delay ?? 0;
  let isConnected = false;
  let isClosed = false;
  let runs = 0;
  let threadId = "thr_mock";

  /** Delivers a stored envelope message when connected. */
  const deliver = (message: AssistantEnvelope): void => {
    if (isConnected) core.receive(JSON.stringify(message));
  };

  const wait = (): Promise<void> =>
    new Promise((resolve) => {
      setTimeout(resolve, delay);
    });

  /** Runs the scenario's outputs for one message, storing and delivering each. */
  const answer = async (message: Parameters<MockTransportOptions["respond"]>[0]): Promise<void> => {
    runs += message.type === "send" ? 1 : 0;
    const runId = `run_${Math.max(runs, 1)}`;
    for await (const output of options.respond(message, { runId, threadId })) {
      await wait();
      if (isClosed) return;
      if ("refused" in output) {
        if (isConnected) core.receive(JSON.stringify({ type: "refused", code: output.refused }));
        continue;
      }
      const seq = log.length + 1;
      const stored: AssistantEnvelope =
        "chunk" in output
          ? { type: "chunk", seq, runId, chunk: output.chunk }
          : { type: "state", seq, state: { runId, ...output.state } };
      log.push(stored);
      deliver(stored);
    }
  };

  /** Connects and replays every stored message after the client's last `seq` (and `overReplay` before it). */
  const connect = async (): Promise<void> => {
    await wait();
    if (isClosed) return;
    isConnected = true;
    core.setStatus(TransportStatus.Open);
    const from = Math.max(0, core.lastSeq - (options.overReplay ?? 0));
    for (const message of log.slice(from)) deliver(message);
  };

  const transport: AssistantTransport = {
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
      threadId = hello.threadId ?? threadId;
      isConnected = false;
      core.setStatus(core.lastSeq > 0 ? TransportStatus.Reconnecting : TransportStatus.Connecting);
      void connect();
    },
    setPageContext: core.setPageContext,
    send(message) {
      core.frame(message);
      if (!isConnected) return false;
      if (message.type === "ping") core.receive(JSON.stringify({ type: "pong" }));
      else void answer(message);
      return true;
    },
    subscribe: core.subscribe,
    onStatus: core.onStatus,
    close() {
      if (isClosed) return;
      isClosed = true;
      isConnected = false;
      core.setStatus(TransportStatus.Closed);
      core.clear();
    },
  };

  return {
    ...transport,
    get status() {
      return core.status;
    },
    get lastSeq() {
      return core.lastSeq;
    },
    get refusal() {
      return core.refusal;
    },
    get stored() {
      return log.length;
    },
    drop() {
      if (isClosed || !isConnected) return;
      isConnected = false;
      core.setStatus(TransportStatus.Reconnecting);
      void connect();
    },
    refuse(code) {
      const { closeCode }: { readonly closeCode?: number } = Enum.meta(AssistantRefusal, code);
      core.receive(JSON.stringify({ type: "refused", code }));
      if (closeCode === undefined) return;
      isConnected = false;
      core.isRefusalClose(closeCode);
    },
  };
}
