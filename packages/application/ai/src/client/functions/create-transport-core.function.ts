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

/** A sequenced frame's head, found anywhere in the first characters of a frame that could not be read whole. */
const SEQ = /"seq"\s*:\s*(\d{1,15})/;

/** Its type, when the same characters show one. */
const TYPE = /"type"\s*:\s*"(chunk|state)"/;

/** The deepest JSON nesting a frame may have before it is parsed by a schema (the answer limit is far lower). */
const MAX_JSON_DEPTH = 64;

/** True when `value` nests deeper than `max`, checked without recursion so a hostile frame cannot overflow the stack. */
function isTooDeep(value: unknown, max: number): boolean {
  const stack: [unknown, number][] = [[value, 1]];
  while (stack.length > 0) {
    const [node, depth] = stack.pop() as [unknown, number];
    if (typeof node !== "object" || node === null) continue;
    if (depth > max) return true;
    for (const child of Object.values(node)) stack.push([child, depth + 1]);
  }
  return false;
}

/** The UTF-8 size of `text` in bytes, counted only when its length leaves the answer in doubt. */
function bytesOf(text: string): number {
  return text.length * 3 <= ASSISTANT_WIRE_LIMITS.frameBytes
    ? text.length
    : new TextEncoder().encode(text).length;
}

/** What a frame whose body was refused shows of itself: its `seq` and kind, `{}` when it shows none. */
function headOf(
  json: unknown,
  text: string,
): { readonly seq?: number; readonly kind?: "chunk" | "state" } {
  if (typeof json === "object" && json !== null) {
    const { type, seq } = json as { readonly type?: unknown; readonly seq?: unknown };
    if (!Number.isSafeInteger(seq) || (seq as number) < 1) return {};
    return { seq: seq as number, ...(type === "chunk" || type === "state" ? { kind: type } : {}) };
  }
  const head = text.slice(0, 4096);
  const seq = SEQ.exec(head);
  const kind = TYPE.exec(head)?.[1] as "chunk" | "state" | undefined;
  return seq === null ? {} : { seq: Number(seq[1]), ...(kind === undefined ? {} : { kind }) };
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

  /**
   * Moves the gate past a frame that could not be read or was refused: by the `seq` its head shows, or, for a frame
   * that names a `seq` it cannot be read for, as the next one expected. A frame with no `seq` at all was not
   * sequenced, so dropping it leaves no gap.
   */
  const skip = (json: unknown, text: string): "dropped" | "gap" | "skipped" => {
    const head = headOf(json, text);
    const seq = head.seq ?? (text.includes('"seq"') ? gate.last + 1 : undefined);
    if (seq === undefined) return "dropped";
    const verdict = gate.check({ type: "state", seq } as AssistantServerMessage);
    if (verdict === "duplicate") return "dropped";
    if (verdict === "gap") return "gap";
    progress();
    notify({ type: "skipped", seq, kind: head.kind ?? "unknown" });
    return "skipped";
  };

  /** A sequenced frame moved the thread on: the run of failures ends. */
  const progress = (): void => {
    if (failures === 0) return;
    failures = 0;
    notify({ type: "attempt", outcome: "opened", failures });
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
    streamId: undefined,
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
        ...(threadId !== null && gate.last === 0 ? { history: true } : {}),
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
      if (outcome === "failed") failures += 1;
      notify({ type: "attempt", outcome, failures });
    },
    skipUnreadable(text) {
      return skip(undefined, text);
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
      if (bytesOf(data) > ASSISTANT_WIRE_LIMITS.frameBytes) return skip(undefined, data);
      let json: unknown;
      try {
        json = JSON.parse(data);
      } catch {
        return skip(undefined, data);
      }
      if (isTooDeep(json, MAX_JSON_DEPTH)) return skip(json, data);
      const parsed = ASSISTANT_SERVER_MESSAGE_SCHEMA.safeParse(json);
      if (!parsed.success) return skip(json, data);
      let message = parsed.data as AssistantServerMessage;
      const verdict = gate.check(message);
      if (verdict === "duplicate") return "dropped";
      if (verdict === "gap") return "gap";
      if (message.type === "chunk" && message.chunk.type === "error")
        message = {
          ...message,
          chunk: {
            ...message.chunk,
            errorText: message.chunk.errorText.slice(0, ASSISTANT_WIRE_LIMITS.errorTextShown),
          },
        };
      if (message.type === "ready" && message.streamId !== undefined)
        core.streamId = message.streamId;
      if (message.type === "history" && message.upTo > gate.last)
        gate = createSeqGate(message.upTo);
      if (message.type === "ready" && message.threadId !== core.hello.threadId) {
        if (core.hello.threadId !== null) core.reset();
        core.hello = { ...core.hello, threadId: message.threadId };
        notify({ type: "thread", threadId: message.threadId });
      }
      if (message.type === "refused") announced = message.code;
      deliver(message);
      if (message.type !== "chunk" && message.type !== "state") return "control";
      progress();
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
