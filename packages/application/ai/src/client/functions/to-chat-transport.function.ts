/**
 * Stackra file contract:
 * Purpose: `toChatTransport(client)`, the bridge from the assistant client to AI SDK `useChat`: a `ChatTransport`
 *          whose `sendMessages` sends the last user message's text through the client (the mode and attachments from
 *          the request body) and streams back the chunks of that answer until `finish`, `abort` or `error`; an abort
 *          signal stops the answer; a refused send, or a refusal naming this send, ends the stream with one `error`
 *          chunk naming the code. Chunks that arrive with no request open (after a decision, a replay, another tab)
 *          are held and announced through `onOrphan`; `reconnectToStream` serves them, then the rest of that run.
 * Boundary: `useChat` owns the messages, the client owns widget state and decisions (ADR 0538 decision 15). Resume is
 *           the transport's (replay after `seq`); `reconnectToStream` returns `null` when nothing is held. Chunks are
 *           held per run, and an open stream takes only its own run's chunks. A skipped frame ends the open stream with
 *           a `part_not_shown` error. A thread reset ends the open stream and drops what is held. The subscriptions
 *           live between `attach()` and its unsubscribe, so a remounted provider leaks none. The error text is a code (`offline`, `busy`, a refusal code), never a stack or a model's words.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 14, 15 and 16).
 */
import type { UIMessage, UIMessageChunk } from "ai";

import type { AssistantChatTransport } from "#client/types/assistant-chat-transport.type";
import type { AssistantClient } from "#client/types/assistant-client.type";
import type { AssistantMode } from "#contracts/wire/assistant-mode.enum";
import type { AttachmentRef } from "#contracts/wire/attachment-ref.type";

/** The chunk types that end an answer's stream. */
const ENDS: ReadonlySet<string> = new Set(["finish", "abort", "error"]);

/** The text of a UI message: its text parts, joined. */
const textOf = (message: UIMessage | undefined): string =>
  (message?.parts ?? []).flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n");

/** One open stream to `useChat`. */
interface Open {
  readonly controller: ReadableStreamDefaultController<UIMessageChunk>;
  ref: string | undefined;
  runId: string | undefined;
  isDone: boolean;
}

/** The error code put into the open stream when a part of the answer could not be shown. */
const NOT_SHOWN = "part_not_shown";

/**
 * A `ChatTransport` over `client`.
 *
 * @example
 * const transport = toChatTransport(client);
 * const detach = transport.attach();
 * const chat = new Chat({ transport });
 */
export function toChatTransport(client: AssistantClient): AssistantChatTransport {
  const orphanListeners = new Set<() => void>();
  let current: Open | undefined;
  const held = new Map<string, UIMessageChunk[]>();
  let detach: (() => void) | undefined;

  const finish = (open: Open): void => {
    if (open.isDone) return;
    open.isDone = true;
    if (current === open) current = undefined;
    open.controller.close();
  };

  /** A stream that becomes the open one: `first` chunks at once, then live chunks of its run until it ends. */
  const openStream = (
    first: readonly UIMessageChunk[],
    runId: string | undefined,
    start: (open: Open) => void,
  ): ReadableStream<UIMessageChunk> => {
    let open: Open | undefined;
    return new ReadableStream<UIMessageChunk>({
      start(controller) {
        open = { controller, ref: undefined, runId, isDone: false };
        current = open;
        for (const chunk of first) controller.enqueue(chunk);
        if (first.some((chunk) => ENDS.has(chunk.type))) finish(open);
        else start(open);
      },
      cancel() {
        if (open !== undefined) {
          open.isDone = true;
          if (current === open) current = undefined;
        }
      },
    });
  };

  /** Subscribes to the client; returns the unsubscribe. A second call while attached changes nothing. */
  const attach = (): (() => void) => {
    if (detach !== undefined) return detach;
    const offs = [
      client.onChunk((chunk, runId) => {
        const open = current;
        if (
          open !== undefined &&
          !open.isDone &&
          !held.has(runId) &&
          (open.runId ?? runId) === runId
        ) {
          open.runId = runId;
          open.controller.enqueue(chunk);
          if (ENDS.has(chunk.type)) finish(open);
          return;
        }
        const run = held.get(runId);
        if (run !== undefined) run.push(chunk);
        else {
          held.set(runId, [chunk]);
          for (const listener of orphanListeners) listener();
        }
      }),
      client.onRefusal((code, ref) => {
        const open = current;
        if (open === undefined || open.isDone || (ref !== undefined && ref !== open.ref)) return;
        open.controller.enqueue({ type: "error", errorText: code });
        finish(open);
      }),
      client.onSkipped(() => {
        const open = current;
        if (open === undefined || open.isDone) return;
        open.controller.enqueue({ type: "error", errorText: NOT_SHOWN });
        finish(open);
      }),
      client.onReset(() => {
        held.clear();
        if (current !== undefined) finish(current);
      }),
    ];
    detach = () => {
      for (const off of offs) off();
      detach = undefined;
    };
    return detach;
  };

  return {
    attach,
    sendMessages({ messages, abortSignal, body }) {
      attach();
      const last = messages.findLast((message) => message.role === "user");
      const extra = (body ?? {}) as {
        mode?: AssistantMode;
        attachments?: readonly AttachmentRef[];
      };
      return Promise.resolve(
        openStream([], undefined, (open) => {
          abortSignal?.addEventListener("abort", () => {
            client.stop();
            finish(open);
          });
          const check = client.send({
            text: textOf(last),
            mode: extra.mode,
            attachments: extra.attachments,
          });
          if (check.ok) open.ref = check.clientId;
          else {
            open.controller.enqueue({ type: "error", errorText: check.reason });
            finish(open);
          }
        }),
      );
    },
    reconnectToStream() {
      attach();
      const next = held.entries().next();
      if (next.done === true) return Promise.resolve(null);
      const [runId, first] = next.value;
      held.delete(runId);
      return Promise.resolve(openStream(first, runId, () => undefined));
    },
    onOrphan(listener) {
      orphanListeners.add(listener);
      return () => orphanListeners.delete(listener);
    },
  };
}
