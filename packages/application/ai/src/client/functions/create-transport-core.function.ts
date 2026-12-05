/**
 * Stackra file contract:
 * Purpose: `createTransportCore(after?)`, the state and rules every assistant transport shares: listeners and status,
 *          the `SeqGate` (apply in order, drop replay duplicates, report a gap), the checked `hello` and outgoing
 *          frames, and the refusal close rule (1008, or 4400 to 4499: closed, never retried).
 * Boundary: no I/O and no timer: the socket, SSE and mock transports own those and call in. An incoming frame that is
 *           not JSON or fails `ASSISTANT_SERVER_MESSAGE_SCHEMA` is dropped, never delivered. An outgoing message that
 *           fails `ASSISTANT_CLIENT_MESSAGE_SCHEMA` throws, since it is the caller's bug, not the network's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12 and 13).
 */
import { Enum } from "@stackra/contracts";

import { TransportStatus } from "#client/enums/transport-status.enum";
import { createSeqGate } from "#client/functions/create-seq-gate.function";
import type { TransportCore } from "#client/types/transport-core.type";
import { ASSISTANT_CLIENT_MESSAGE_SCHEMA } from "#contracts/wire/assistant-client-message-schema.constant";
import { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import { ASSISTANT_SERVER_MESSAGE_SCHEMA } from "#contracts/wire/assistant-server-message-schema.constant";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/** The refusal each refusal close code stands for. */
const BY_CLOSE_CODE = new Map(
  Enum.values(AssistantRefusal).flatMap((code) => {
    const { closeCode }: { readonly closeCode?: number } = Enum.meta(AssistantRefusal, code);
    return closeCode === undefined ? [] : [[closeCode, code] as const];
  }),
);

/**
 * A fresh transport core that has applied every `seq` up to `after`.
 *
 * @example
 * const core = createTransportCore();
 * socket.onmessage = (event) => { if (core.receive(event.data) === "gap") resync(); };
 */
export function createTransportCore(after = 0): TransportCore {
  const gate = createSeqGate(after);
  const messageListeners = new Set<(message: AssistantServerMessage) => void>();
  const statusListeners = new Set<(status: TransportStatus) => void>();
  let status: TransportStatus = TransportStatus.Connecting;
  let refusal: AssistantRefusal | undefined;
  let announced: AssistantRefusal | undefined;

  const core: TransportCore = {
    get status() {
      return status;
    },
    get lastSeq() {
      return gate.last;
    },
    get refusal() {
      return refusal;
    },
    hello: { threadId: null },
    setStatus(next) {
      if (next === status) return;
      status = next;
      for (const listener of statusListeners) listener(next);
    },
    setPageContext(pageContext) {
      core.hello = { ...core.hello, pageContext };
    },
    helloFrame() {
      const { threadId, pageContext } = core.hello;
      return JSON.stringify({
        type: "hello",
        threadId,
        ...(gate.last > 0 ? { after: gate.last } : {}),
        ...(pageContext === undefined ? {} : { pageContext }),
      });
    },
    frame(message) {
      const checked = ASSISTANT_CLIENT_MESSAGE_SCHEMA.safeParse(message);
      if (!checked.success) throw new TypeError(`assistant: invalid ${message.type} message`);
      return JSON.stringify(checked.data);
    },
    receive(data) {
      if (typeof data !== "string") return "dropped";
      let json: unknown;
      try {
        json = JSON.parse(data);
      } catch {
        return "dropped";
      }
      const parsed = ASSISTANT_SERVER_MESSAGE_SCHEMA.safeParse(json);
      if (!parsed.success) return "dropped";
      const message = parsed.data as AssistantServerMessage;
      const verdict = gate.check(message);
      if (verdict === "duplicate") return "dropped";
      if (verdict === "gap") return "gap";
      if (message.type === "refused") announced = message.code;
      for (const listener of messageListeners) listener(message);
      return "applied";
    },
    isRefusalClose(code) {
      const isRefusal = code === 1008 || (code >= 4400 && code < 4500);
      if (!isRefusal) return false;
      refusal = announced ?? BY_CLOSE_CODE.get(code) ?? AssistantRefusal.Forbidden;
      core.setStatus(TransportStatus.Closed);
      return true;
    },
    subscribe(listener) {
      messageListeners.add(listener);
      return () => messageListeners.delete(listener);
    },
    onStatus(listener) {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    clear() {
      messageListeners.clear();
      statusListeners.clear();
    },
  };
  return core;
}
