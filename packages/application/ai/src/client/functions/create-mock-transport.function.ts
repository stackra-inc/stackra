/**
 * Stackra file contract:
 * Purpose: `createMockTransport(options)`, an in-memory assistant transport and server in one, for tests, demos and
 *          products building against the kit before a server exists: each client message is answered by
 *          `options.respond`; every chunk and run state is stored with the thread's next `seq` and delivered through
 *          the same `TransportCore` as the real transports; each connection starts with `ready` naming the thread; `drop()` cuts the connection (outputs keep being stored)
 *          and the reconnect replays after the last applied `seq`; `replayGone()` closes with 4410, so the client starts
 *          over and the mock answers its `hello` with the thread's `history` (user and assistant turns); `refuse(code)`
 *          ends it with a refusal.
 * Boundary: no network, no timer beyond the delay between outputs. It behaves as the server must (ADR 0538 decision
 *           12: store per thread, replay after `seq`, `refused` and `pong` never stored), and `overReplay` re-sends a
 *           few stored messages on reconnect to prove the client drops duplicates. Not for production use.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12, 13 and 39).
 */
import { Enum } from "@stackra/contracts";

import { TransportStatus } from "#client/enums/transport-status.enum";
import { createTransportCore } from "#client/functions/create-transport-core.function";
import { exposeTransport } from "#client/functions/expose-transport.function";
import type { MockTransport } from "#client/types/mock-transport.type";
import type { MockTransportOptions } from "#client/types/mock-transport-options.type";
import { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import type { AssistantEnvelope } from "#contracts/wire/assistant-envelope.type";
import type { HistoryTurn } from "#contracts/wire/history-turn.type";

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
  const turns: HistoryTurn[] = [];
  let answerText = "";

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
    if (message.type === "send")
      turns.push({ id: message.clientId, role: "user", text: message.text });
    for await (const output of options.respond(message, { runId, threadId })) {
      await wait();
      if (isClosed) return;
      if ("refused" in output) {
        const ref =
          output.ref ??
          (message.type === "send"
            ? message.clientId
            : message.type === "decide"
              ? message.token
              : message.type === "reply"
                ? message.askId
                : undefined);
        if (isConnected)
          core.receive(
            JSON.stringify({
              type: "refused",
              code: output.refused,
              ...(ref === undefined ? {} : { ref }),
            }),
          );
        continue;
      }
      const seq = log.length + 1;
      const stored: AssistantEnvelope =
        "chunk" in output
          ? { type: "chunk", seq, runId, chunk: output.chunk }
          : { type: "state", seq, state: { runId, ...output.state } };
      log.push(stored);
      if ("chunk" in output && output.chunk.type === "text-delta") answerText += output.chunk.delta;
      if ("chunk" in output && output.chunk.type === "finish") {
        turns.push({ id: `m_${runId}_${log.length}`, role: "assistant", text: answerText });
        answerText = "";
      }
      deliver(stored);
    }
  };

  /** Connects and replays every stored message after the client's last `seq` (and `overReplay` before it). */
  const connect = async (): Promise<void> => {
    await wait();
    if (isClosed) return;
    isConnected = true;
    const wantsHistory = core.hello.threadId !== null && core.lastSeq === 0 && log.length > 0;
    core.receive(JSON.stringify({ type: "ready", threadId }));
    if (wantsHistory)
      core.receive(JSON.stringify({ type: "history", threadId, upTo: log.length, turns }));
    core.attempt("opened");
    core.setStatus(TransportStatus.Open);
    const from = Math.max(0, core.lastSeq - (options.overReplay ?? 0));
    for (const message of log.slice(from)) deliver(message);
  };

  const transport = exposeTransport(core, {
    isClosed: () => isClosed,
    open: (hello) => {
      threadId = hello.threadId ?? threadId;
      isConnected = false;
      void connect();
    },
    write: (_frame, message) => {
      if (!isConnected) return false;
      if (message.type === "ping") core.receive(JSON.stringify({ type: "pong" }));
      else void answer(message);
      return true;
    },
    shut: () => {
      isClosed = true;
      isConnected = false;
    },
  });

  return Object.defineProperties(transport, {
    stored: { get: () => log.length },
    drop: {
      value: (): void => {
        if (isClosed || !isConnected) return;
        isConnected = false;
        core.setStatus(TransportStatus.Reconnecting);
        void connect();
      },
    },
    replayGone: {
      value: (): void => {
        if (isClosed) return;
        isConnected = false;
        core.isRefusalClose(4410);
        core.setStatus(TransportStatus.Reconnecting);
        void connect();
      },
    },
    refuse: {
      value: (code: AssistantRefusal): void => {
        const { closeCode }: { readonly closeCode?: number } = Enum.meta(AssistantRefusal, code);
        core.receive(JSON.stringify({ type: "refused", code }));
        if (closeCode === undefined) return;
        isConnected = false;
        core.isRefusalClose(closeCode);
      },
    },
  }) as MockTransport;
}
