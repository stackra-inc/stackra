/**
 * Stackra file contract:
 * Purpose: `toChatTransport(client)`, the bridge from the assistant client to AI SDK `useChat`: a `ChatTransport`
 *          whose `sendMessages` sends the last user message's text through the client (the mode and attachments from
 *          the request body) and streams back the chunks of that answer until `finish`, `abort` or `error`; an abort
 *          signal stops the answer; a refused send, or a refusal naming this send, ends the stream with one `error`
 *          chunk naming the code. Chunks that arrive with no request open (after a decision, a replay, another tab)
 *          are held and announced through `onOrphan`; `reconnectToStream` serves them, then the rest of that run.
 * Boundary: `useChat` owns the messages, the client owns widget state and decisions (ADR 0538 decision 15). Resume is
 *           the transport's (replay after `seq`); `reconnectToStream` returns `null` when nothing is held. A stream
 *           cancelled by its reader stops listening at once. A thread reset drops what is held. The error text is a code (`offline`, `busy`, a refusal code), never a stack or a model's words.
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
  isDone: boolean;
}

/**
 * A `ChatTransport` over `client`.
 *
 * @example
 * const chat = new Chat({ transport: toChatTransport(client) });
 * chat.sendMessage({ text: "Late orders?" }, { body: { mode: "ask" } });
 */
export function toChatTransport(client: AssistantClient): AssistantChatTransport {
  const orphanListeners = new Set<() => void>();
  let current: Open | undefined;
  let held: UIMessageChunk[] = [];

  const finish = (open: Open): void => {
    if (open.isDone) return;
    open.isDone = true;
    if (current === open) current = undefined;
    open.controller.close();
  };

  /** A stream that becomes the open one: `first` chunks at once, then live chunks until the answer ends. */
  const openStream = (
    first: readonly UIMessageChunk[],
    start: (open: Open) => void,
  ): ReadableStream<UIMessageChunk> => {
    let open: Open | undefined;
    return new ReadableStream<UIMessageChunk>({
      start(controller) {
        open = { controller, ref: undefined, isDone: false };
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

  client.onChunk((chunk) => {
    if (current !== undefined && !current.isDone) {
      current.controller.enqueue(chunk);
      if (ENDS.has(chunk.type)) finish(current);
      return;
    }
    held.push(chunk);
    if (held.length === 1) for (const listener of orphanListeners) listener();
  });
  client.onRefusal((code, ref) => {
    const open = current;
    if (open === undefined || open.isDone || (ref !== undefined && ref !== open.ref)) return;
    open.controller.enqueue({ type: "error", errorText: code });
    finish(open);
  });
  client.onReset(() => {
    held = [];
  });

  return {
    sendMessages({ messages, abortSignal, body }) {
      const last = messages.findLast((message) => message.role === "user");
      const extra = (body ?? {}) as {
        mode?: AssistantMode;
        attachments?: readonly AttachmentRef[];
      };
      held = [];
      return Promise.resolve(
        openStream([], (open) => {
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
      if (held.length === 0) return Promise.resolve(null);
      const first = held;
      held = [];
      return Promise.resolve(openStream(first, () => undefined));
    },
    onOrphan(listener) {
      orphanListeners.add(listener);
      return () => orphanListeners.delete(listener);
    },
  };
}
