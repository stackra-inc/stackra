/**
 * Stackra file contract:
 * Purpose: `createTransportCore(after?)`, the state and rules every assistant transport shares: listeners and status,
 *          the `SeqGate` (apply in order, drop replay duplicates, report a gap), the checked `hello` and outgoing
 *          frames, the refusal close rule (1008, or 4400 to 4499: closed, never retried; 4410 resets the thread), the
 *          thread named by `ready`, connection attempts and notices.
 * Boundary: no I/O and no timer: the socket, SSE and mock transports own those and call in. An incoming frame that is
 *           not JSON or fails `ASSISTANT_SERVER_MESSAGE_SCHEMA` is never delivered; when its envelope head (`chunk` or
 *           `state` with a `seq`) is sound, or a frame over the size bound shows one, the gate still moves past it and
 *           a `skipped` notice tells the client, so one refused chunk cannot stall the thread in a resync loop. An outgoing message that
 *           fails `ASSISTANT_CLIENT_MESSAGE_SCHEMA` throws, since it is the caller's bug, not the network's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12 and 13).
 */
import { Enum } from "@stackra/contracts";

import { TransportStatus } from "#client/enums/transport-status.enum";
import { createSeqGate } from "#client/functions/create-seq-gate.function";
import type { TransportCore } from "#client/types/transport-core.type";
import type { TransportNotice } from "#client/types/transport-notice.type";
import { ASSISTANT_CLIENT_MESSAGE_SCHEMA } from "#contracts/wire/assistant-client-message-schema.constant";
import { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import { ASSISTANT_SERVER_MESSAGE_SCHEMA } from "#contracts/wire/assistant-server-message-schema.constant";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/** The refusal each refusal close code stands for. */
const BY_CLOSE_CODE = new Map(
  Enum.values(AssistantRefusal).flatMap((code) => {
    const { closeCode }: { readonly closeCode?: number } = Enum.meta(AssistantRefusal, code);
    return closeCode === undefined ? [] : [[closeCode, code] as const];
  }),
);

/** The head of a sequenced frame, read from its first characters when the frame is too large to parse. */
const HEAD = /^\s*\{\s*"type"\s*:\s*"(chunk|state)"\s*,\s*"seq"\s*:\s*(\d{1,15})\b/;

/** The `seq` of a sequenced frame whose body was refused, or `undefined` when its head is not sound either. */
function seqOfHead(json: unknown, data: string): number | undefined {
  if (typeof json === "object" && json !== null) {
    const { type, seq } = json as { readonly type?: unknown; readonly seq?: unknown };
    return (type === "chunk" || type === "state") &&
      Number.isSafeInteger(seq) &&
      (seq as number) >= 1
      ? (seq as number)
      : undefined;
  }
  const match = HEAD.exec(data.slice(0, 200));
  return match === null ? undefined : Number(match[2]);
}

/**
 * A fresh transport core that has applied every `seq` up to `after`.
 *
 * @example
 * const core = createTransportCore();
 * socket.onmessage = (event) => { if (core.receive(event.data) === "gap") resync(); };
 */
export function createTransportCore(after = 0): TransportCore {
  let gate = createSeqGate(after);
  const messageListeners = new Set<(message: AssistantServerMessage) => void>();
  const statusListeners = new Set<(status: TransportStatus) => void>();
  const noticeListeners = new Set<(notice: TransportNotice) => void>();
  let status: TransportStatus = TransportStatus.Connecting;
  let refusal: AssistantRefusal | undefined;
  let announced: AssistantRefusal | undefined;
  let failures = 0;

  const notify = (notice: TransportNotice): void => {
    for (const listener of noticeListeners) listener(notice);
  };
  const deliver = (message: AssistantServerMessage): void => {
    for (const listener of messageListeners) listener(message);
  };

  /** Moves the gate past a frame whose body was refused, when its head shows a sound `seq`. */
  const skip = (json: unknown, data: string): "dropped" | "gap" | "skipped" => {
    const seq = seqOfHead(json, data);
    if (seq === undefined) return "dropped";
    const verdict = gate.check({ type: "state", seq } as AssistantServerMessage);
    if (verdict === "duplicate") return "dropped";
    if (verdict === "gap") return "gap";
    notify({ type: "skipped", seq });
    return "skipped";
  };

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
    helloFrame(ticket) {
      const { threadId, pageContext } = core.hello;
      announced = undefined;
      return JSON.stringify({
        type: "hello",
        threadId,
        ...(gate.last > 0 ? { after: gate.last } : {}),
        ...(pageContext === undefined ? {} : { pageContext }),
        ...(ticket === undefined ? {} : { ticket }),
      });
    },
    reset() {
      gate = createSeqGate(0);
      announced = undefined;
      notify({ type: "reset" });
    },
    attempt(outcome) {
      failures = outcome === "opened" ? 0 : failures + 1;
      notify({ type: "attempt", outcome, failures });
    },
    refuseLocally(code, ref) {
      deliver({ type: "refused", code, ...(ref === undefined ? {} : { ref }) });
    },
    frame(message) {
      const checked = ASSISTANT_CLIENT_MESSAGE_SCHEMA.safeParse(message);
      if (!checked.success) throw new TypeError(`assistant: invalid ${message.type} message`);
      return JSON.stringify(checked.data);
    },
    receive(data) {
      if (typeof data !== "string") return "dropped";
      if (data.length > ASSISTANT_WIRE_LIMITS.frameBytes) return skip(undefined, data);
      let json: unknown;
      try {
        json = JSON.parse(data);
      } catch {
        return "dropped";
      }
      const parsed = ASSISTANT_SERVER_MESSAGE_SCHEMA.safeParse(json);
      if (!parsed.success) return skip(json, data);
      const message = parsed.data as AssistantServerMessage;
      const verdict = gate.check(message);
      if (verdict === "duplicate") return "dropped";
      if (verdict === "gap") return "gap";
      if (message.type === "ready" && message.threadId !== core.hello.threadId) {
        if (core.hello.threadId !== null) core.reset();
        core.hello = { ...core.hello, threadId: message.threadId };
        notify({ type: "thread", threadId: message.threadId });
      }
      if (message.type === "refused") announced = message.code;
      deliver(message);
      return "applied";
    },
    isRefusalClose(code) {
      if (code === 4410) {
        core.reset();
        return false;
      }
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
    onNotice(listener) {
      noticeListeners.add(listener);
      return () => noticeListeners.delete(listener);
    },
    clear() {
      messageListeners.clear();
      statusListeners.clear();
      noticeListeners.clear();
    },
  };
  return core;
}
