/**
 * Stackra file contract:
 * Purpose: `toChatTransport(client)`, the bridge from the assistant client to AI SDK `useChat`: a `ChatTransport`
 *          whose `sendMessages` sends the last user message's text through the client (the mode and attachments from
 *          the request body) and streams back the chunks of that answer until `finish`, `abort` or `error`; an abort
 *          signal stops the answer; a refused send or refusal ends the stream with one `error` chunk naming the code.
 * Boundary: `useChat` owns the messages, the client owns widget state and decisions (ADR 0538 decision 15). Resume is
 *           the transport's (replay after `seq`), so `reconnectToStream` has nothing to add and returns `null`. The
 *           error text is a code (`offline`, `busy`, a refusal code), never a stack or a model's words.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 14, 15 and 16).
 */
import type { ChatTransport, UIMessage, UIMessageChunk } from "ai";

import type { AssistantClient } from "#client/types/assistant-client.type";
import type { AssistantMode } from "#contracts/wire/assistant-mode.enum";
import type { AttachmentRef } from "#contracts/wire/attachment-ref.type";

/** The chunk types that end an answer's stream. */
const ENDS: ReadonlySet<string> = new Set(["finish", "abort", "error"]);

/** The text of a UI message: its text parts, joined. */
const textOf = (message: UIMessage | undefined): string =>
  (message?.parts ?? []).flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n");

/**
 * A `ChatTransport` over `client`.
 *
 * @example
 * const chat = useChat({ transport: useMemo(() => toChatTransport(client), [client]) });
 * chat.sendMessage({ text: "Late orders?" }, { body: { mode: "ask" } });
 */
export function toChatTransport(client: AssistantClient): ChatTransport<UIMessage> {
  return {
    sendMessages({ messages, abortSignal, body }) {
      const last = messages.findLast((message) => message.role === "user");
      const extra = (body ?? {}) as {
        mode?: AssistantMode;
        attachments?: readonly AttachmentRef[];
      };
      return Promise.resolve(
        new ReadableStream<UIMessageChunk>({
          start(controller) {
            let isDone = false;
            const finish = (): void => {
              if (isDone) return;
              isDone = true;
              offChunk();
              offRefusal();
              controller.close();
            };
            const fail = (code: string): void => {
              if (isDone) return;
              controller.enqueue({ type: "error", errorText: code });
              finish();
            };
            const offChunk = client.onChunk((chunk) => {
              if (isDone) return;
              controller.enqueue(chunk);
              if (ENDS.has(chunk.type)) finish();
            });
            const offRefusal = client.onRefusal((code) => fail(code));
            abortSignal?.addEventListener("abort", () => {
              client.stop();
              finish();
            });
            const check = client.send({
              text: textOf(last),
              mode: extra.mode,
              attachments: extra.attachments,
            });
            if (!check.ok) fail(check.reason);
          },
        }),
      );
    },
    reconnectToStream: () => Promise.resolve(null),
  };
}
