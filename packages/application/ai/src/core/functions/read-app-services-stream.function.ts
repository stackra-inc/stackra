/**
 * Stackra file contract:
 * Purpose: `readAppServicesStream(body, options)`, the AI SDK v4 stream parts of one app-services AI answer: the
 *          route streams UI message stream parts as server-sent events (`data: {json}` blocks, ended by
 *          `data: [DONE]`), and this turns them into what `doStream` answers: `stream-start` with the call's warnings,
 *          `response-metadata` with the message id, the text and reasoning blocks as they come, `error` for an error
 *          part, and one `finish` with the token counts and the credits the platform metered.
 * Boundary: pure over Web Streams and `TextDecoder` only, so it runs on workerd. A line that is not JSON, a part type
 *           it does not know (`start-step`, `finish-step`, a data part) and anything after `[DONE]` are skipped. The
 *           finish reason is `error` when the answer carried an error part and `stop` otherwise (the route sends no
 *           reason); an answer that ends with no `finish` part gets an `error` part and an `error` finish, so a cut
 *           connection is never read as a complete answer. A read that fails after the caller's `abortSignal`
 *           aborted errors the stream with that abort instead, so a cancel is never reported as a failed answer
 *           (`streamText` and `generateText` then see the abort as it is). With `includeRaw`, each parsed event also
 *           goes out as a `raw` part. Nothing is logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0156 (decision 2: provider drivers); STA-3635 (P5, S13: the app-services model driver).
 */
import type { LanguageModelV4StreamPart } from "#core/types/language-model-v4-stream-part.type";
import type { ReadAppServicesStreamOptions } from "#core/types/read-app-services-stream-options.type";

/** The provider key the credits are reported under in `providerMetadata`. */
const PROVIDER = "app_services";

/** `value[name]` when `value` is an object, else undefined. */
const field = (value: unknown, name: string): unknown =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)[name]
    : undefined;

/** `value` when it is a whole count of zero or more, else undefined. */
const count = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;

/** `value` when it is a string, else undefined. */
const text = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

/** The events of the complete blocks in `buffer`, and what is left of it. */
function takeEvents(buffer: string): {
  readonly events: unknown[];
  readonly rest: string;
  readonly done: boolean;
} {
  const blocks = buffer.replaceAll("\r\n", "\n").split("\n\n");
  const rest = blocks.pop() ?? "";
  const events: unknown[] = [];
  let done = false;
  for (const block of blocks) {
    const data = block
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (data === "") continue;
    if (data === "[DONE]") {
      done = true;
      break;
    }
    try {
      events.push(JSON.parse(data));
    } catch {
      // A block that is not JSON carries nothing for the model's answer.
    }
  }
  return { events, rest, done };
}

/**
 * The v4 stream parts of the route's answer `body`.
 *
 * @param body - the answer's bytes (server-sent events of UI message stream parts).
 * @param options - the warnings to send first, whether raw events go out too, and the caller's abort signal.
 * @example
 * return { stream: readAppServicesStream(response.body, { warnings, includeRaw: false }) };
 */
export function readAppServicesStream(
  body: ReadableStream<Uint8Array>,
  options: ReadAppServicesStreamOptions,
): ReadableStream<LanguageModelV4StreamPart> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let failed = false;
  let finished = false;
  let ended = false;

  /** The v4 parts of one UI message stream part. */
  const partsOf = (event: unknown): LanguageModelV4StreamPart[] => {
    const type = field(event, "type");
    const id = text(field(event, "id")) ?? "0";
    switch (type) {
      case "start": {
        const messageId = text(field(event, "messageId"));
        return messageId === undefined ? [] : [{ type: "response-metadata", id: messageId }];
      }
      case "text-start":
      case "text-end":
      case "reasoning-start":
      case "reasoning-end": {
        return [{ type, id }];
      }
      case "text-delta":
      case "reasoning-delta": {
        const delta = text(field(event, "delta"));
        return delta === undefined || delta === "" ? [] : [{ type, id, delta }];
      }
      case "error": {
        failed = true;
        return [
          { type: "error", error: text(field(event, "errorText")) ?? "The AI answer failed" },
        ];
      }
      case "finish": {
        finished = true;
        const metadata = field(event, "messageMetadata");
        const credits = count(field(metadata, "credits"));
        return [
          {
            type: "finish",
            finishReason: { unified: failed ? "error" : "stop", raw: undefined },
            usage: {
              inputTokens: {
                total: count(field(metadata, "inputTokens")),
                noCache: undefined,
                cacheRead: undefined,
                cacheWrite: undefined,
              },
              outputTokens: {
                total: count(field(metadata, "outputTokens")),
                text: undefined,
                reasoning: undefined,
              },
            },
            ...(credits === undefined ? {} : { providerMetadata: { [PROVIDER]: { credits } } }),
          },
        ];
      }
      default: {
        return [];
      }
    }
  };

  /** Enqueues the parts of `events`, each raw event first when asked. */
  const emit = (
    controller: ReadableStreamDefaultController<LanguageModelV4StreamPart>,
    events: readonly unknown[],
  ): number => {
    let sent = 0;
    for (const event of events) {
      if (finished) break;
      if (options.includeRaw) controller.enqueue({ type: "raw", rawValue: event });
      for (const part of partsOf(event)) {
        controller.enqueue(part);
        sent += 1;
      }
    }
    return sent;
  };

  /**
   * Closes the stream, with an `error` finish when the answer never finished. The error part is added only when the
   * answer sent none of its own, so a failed answer that stops after its `error` part reports one error, not two.
   */
  const close = (controller: ReadableStreamDefaultController<LanguageModelV4StreamPart>): void => {
    ended = true;
    if (!finished) {
      if (!failed)
        controller.enqueue({ type: "error", error: "The AI answer ended before it finished" });
      controller.enqueue({
        type: "finish",
        finishReason: { unified: "error", raw: undefined },
        usage: {
          inputTokens: {
            total: undefined,
            noCache: undefined,
            cacheRead: undefined,
            cacheWrite: undefined,
          },
          outputTokens: { total: undefined, text: undefined, reasoning: undefined },
        },
      });
    }
    controller.close();
    void reader.cancel().catch(() => undefined);
  };

  return new ReadableStream<LanguageModelV4StreamPart>({
    start(controller) {
      controller.enqueue({ type: "stream-start", warnings: [...options.warnings] });
    },
    async pull(controller) {
      // A pull that hands nothing on is not called again, so it reads until a part is out or the answer ended.
      for (;;) {
        if (ended) return;
        let chunk: ReadableStreamReadResult<Uint8Array>;
        try {
          chunk = await reader.read();
        } catch (error) {
          // The caller cancelled: hand its abort on as it is, never as an answer that ended early.
          if (options.abortSignal?.aborted === true) {
            ended = true;
            controller.error(error);
            return;
          }
          close(controller);
          return;
        }
        buffer += chunk.done ? decoder.decode() : decoder.decode(chunk.value, { stream: true });
        const { events, rest, done } = takeEvents(chunk.done ? `${buffer}\n\n` : buffer);
        buffer = rest;
        const sent = emit(controller, events);
        if (chunk.done || done || finished) {
          close(controller);
          return;
        }
        if (sent > 0) return;
      }
    },
    cancel(reason) {
      ended = true;
      return reader.cancel(reason);
    },
  });
}
