/**
 * Stackra file contract:
 * Purpose: `createCloudflareGateway(options)`, the Cloudflare AI Gateway as a `ModelProviderDriver`: each model calls
 *          the gateway's OpenAI-compatible chat endpoint with `fetch` (settled or streamed as server-sent events),
 *          maps the answer and its finish reason to the AI SDK's v4 result and stream parts, and meters every call in
 *          millionths of a cent: the provider's reported usage when it arrives, else a conservative estimate
 *          (`estimateTokens`) of the prompt and of the text that arrived, a cut stream included and marked.
 * Boundary: no SDK, only `fetch`; the token comes from the host per call and is sent only in the gateway's auth
 *           header; the account and gateway ids are checked, and the base URL must be `https:`. Text turns only: a
 *           turn with tools is refused before any call (`tools_not_supported`, no fault of the provider). Nothing is
 *           logged; every failure is a code, never answer text, and the connection is closed on any stream error. A
 *           meter failure keeps the answer and is reported to `onMeterFailure`, never retried or billed twice.
 *           Residency: the region only labels the usage; where the upstream behind the compat endpoint keeps data is
 *           the provider terms' to state (`checkProviderTerms`).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29, 30 and 34); ADR 0100 (decision 14).
 */
import type { ModelProviderDriver } from "@stackra/ai";

import { costMicroCents } from "#cloudflare/functions/cost-micro-cents.function";
import { finishReasonOf } from "#cloudflare/functions/finish-reason-of.function";
import type { CloudflareGatewayOptions } from "#cloudflare/types/cloudflare-gateway-options.type";
import type { GatewayUsage } from "#cloudflare/types/gateway-usage.type";
import { estimateTokens } from "#core/functions/estimate-tokens.function";
import { gatewayFailure } from "#core/functions/gateway-failure.function";
import { generatedText } from "#core/functions/generated-text.function";
import { plainMessages } from "#core/functions/plain-messages.function";
import type { V4CallOptions } from "#core/types/v4-call-options.type";
import type { V4Model } from "#core/types/v4-model.type";
import type { V4StreamPart } from "#core/types/v4-stream-part.type";
import type { V4StreamResult } from "#core/types/v4-stream-result.type";

/** What the chat endpoint answers, as far as it is read. */
interface ChatAnswer {
  readonly choices?: readonly {
    readonly message?: { readonly content?: string | null };
    readonly delta?: { readonly content?: string | null };
    readonly finish_reason?: string | null;
  }[];
  readonly usage?: { readonly prompt_tokens?: number; readonly completion_tokens?: number };
  readonly error?: unknown;
}

/** An account or gateway id: no `/`, `?` or `..` can change the path. */
const ID = /^[\w-]{1,128}$/;

/** Whether an HTTP failure is the provider's fault: a 5xx, a 408 or a 429; any other 4xx is the request's. */
const isFault = (status: number): boolean => status >= 500 || status === 408 || status === 429;

/** One SSE frame's JSON, or a code-only failure: a frame's text never reaches an error. */
function frameOf(data: string): ChatAnswer {
  let chunk: ChatAnswer;
  try {
    chunk = JSON.parse(data) as ChatAnswer;
  } catch {
    throw gatewayFailure("gateway_bad_frame");
  }
  if (chunk.error !== undefined && chunk.error !== null)
    throw gatewayFailure("gateway_stream_error");
  return chunk;
}

/** The data of every complete event in `buffer`, and what is left of it. */
function eventsOf(buffer: string): { readonly data: string[]; readonly rest: string } {
  const events = buffer.split("\n\n");
  const rest = events.pop() ?? "";
  const data = events.map((event) =>
    event
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .join(""),
  );
  return { data, rest };
}

/**
 * The Cloudflare AI Gateway.
 *
 * @throws RangeError when the account or gateway id is malformed, or the base URL is not `https:`.
 * @example
 * const cloudflare = createCloudflareGateway({ accountId, gateway, token: () => secrets.get("cf_ai"), prices, meter });
 */
export function createCloudflareGateway(options: CloudflareGatewayOptions): ModelProviderDriver {
  const provider = options.provider ?? "cloudflare";
  const request = options.fetch ?? globalThis.fetch;
  const base = options.baseUrl ?? "https://gateway.ai.cloudflare.com/v1";
  if (!ID.test(options.accountId) || !ID.test(options.gateway))
    throw new RangeError("createCloudflareGateway: malformed account or gateway id");
  if (new URL(base).protocol !== "https:")
    throw new RangeError("createCloudflareGateway: the base URL must be https");
  const url = `${base}/${options.accountId}/${options.gateway}/compat/chat/completions`;

  const post = async (modelId: string, call: V4CallOptions, stream: boolean): Promise<Response> => {
    if ((call.tools?.length ?? 0) > 0) throw gatewayFailure("tools_not_supported", false);
    const response = await request(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "cf-aig-authorization": `Bearer ${await options.token()}`,
      },
      body: JSON.stringify({
        model: modelId,
        messages: plainMessages(call.prompt),
        ...(call.maxOutputTokens === undefined ? {} : { max_tokens: call.maxOutputTokens }),
        ...(call.temperature === undefined ? {} : { temperature: call.temperature }),
        ...(stream ? { stream: true, stream_options: { include_usage: true } } : {}),
      }),
      ...(call.abortSignal === undefined ? {} : { signal: call.abortSignal }),
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw gatewayFailure(`gateway_http_${response.status}`, isFault(response.status));
    }
    return response;
  };

  return {
    provider,
    model(modelId, region) {
      /** Meters one call; a failure keeps the answer and is reported, never retried. */
      const meter = async (
        call: V4CallOptions,
        usage: ChatAnswer["usage"],
        text: string,
        cut: boolean,
      ): Promise<void> => {
        const reportedIn = usage?.prompt_tokens;
        const reportedOut = usage?.completion_tokens;
        const inputTokens =
          reportedIn ??
          estimateTokens(
            plainMessages(call.prompt)
              .map((each) => each.content)
              .join("\n"),
          );
        // A cut stream counts at least what arrived, even when an earlier usage frame reported less.
        const outputTokens = cut
          ? Math.max(estimateTokens(text), reportedOut ?? 0)
          : (reportedOut ?? estimateTokens(text));
        const record: GatewayUsage = {
          provider,
          model: modelId,
          region,
          inputTokens,
          outputTokens,
          costMicroCents: costMicroCents(options.prices[modelId], inputTokens, outputTokens),
          estimated: reportedIn === undefined || reportedOut === undefined || cut,
          cut,
        };
        try {
          await options.meter(record);
        } catch {
          options.onMeterFailure?.(record);
        }
      };
      const model: V4Model = {
        specificationVersion: "v4",
        provider,
        modelId,
        supportedUrls: {},
        async doGenerate(call: V4CallOptions) {
          const response = await post(modelId, call, false);
          let answer: ChatAnswer;
          try {
            answer = (await response.json()) as ChatAnswer;
          } catch {
            throw gatewayFailure("gateway_bad_answer");
          }
          const choice = answer.choices?.[0];
          const text = choice?.message?.content ?? "";
          // The meter runs beside the answer, outside any breaker timeout: a slow meter never fails the call.
          void meter(call, answer.usage, text, false);
          return {
            ...generatedText(text, answer.usage?.prompt_tokens, answer.usage?.completion_tokens),
            finishReason: finishReasonOf(choice?.finish_reason),
          };
        },
        async doStream(call: V4CallOptions) {
          const body = (await post(modelId, call, true)).body;
          if (body === null) throw gatewayFailure("gateway_no_body");
          const reader = body.pipeThrough(new TextDecoderStream()).getReader();
          let buffer = "";
          let text = "";
          let isStarted = false;
          let isSettled = false;
          let reason: string | null | undefined;
          let usage: ChatAnswer["usage"];
          const settle = async (cut: boolean) => {
            if (isSettled) return;
            isSettled = true;
            void meter(call, usage, text, cut);
          };
          /** Applies one frame; true when it sent a part. */
          const apply = (
            data: string,
            controller: ReadableStreamDefaultController<V4StreamPart>,
          ) => {
            if (data === "" || data === "[DONE]") return false;
            const chunk = frameOf(data);
            if (chunk.usage !== undefined) usage = chunk.usage;
            const choice = chunk.choices?.[0];
            if (choice?.finish_reason !== undefined && choice.finish_reason !== null)
              reason = choice.finish_reason;
            const delta = choice?.delta?.content ?? "";
            if (delta === "") return false;
            if (!isStarted) controller.enqueue({ type: "text-start", id: "t0" });
            isStarted = true;
            text += delta;
            controller.enqueue({ type: "text-delta", id: "t0", delta });
            return true;
          };
          const stream = new ReadableStream<V4StreamPart>({
            start(controller) {
              controller.enqueue({ type: "stream-start", warnings: [] });
            },
            async pull(controller) {
              try {
                // Read until a part goes out: a frame carrying only usage or `[DONE]` sends nothing by itself.
                for (;;) {
                  // oxlint-disable-next-line no-await-in-loop -- reason: one read after another, until a part is sent
                  const { done, value } = await reader.read();
                  if (done) break;
                  const parsed = eventsOf((buffer + value).replaceAll("\r\n", "\n"));
                  buffer = parsed.rest;
                  let isSent = false;
                  for (const data of parsed.data) isSent = apply(data, controller) || isSent;
                  if (isSent) return;
                }
                // The last frame may come without its blank line.
                for (const data of eventsOf(`${buffer.replaceAll("\r\n", "\n")}\n\n`).data)
                  apply(data, controller);
                buffer = "";
                if (isStarted) controller.enqueue({ type: "text-end", id: "t0" });
                await settle(false);
                const input = usage?.prompt_tokens;
                const output = usage?.completion_tokens;
                controller.enqueue({
                  type: "finish",
                  finishReason: finishReasonOf(reason),
                  usage: {
                    inputTokens: {
                      total: input,
                      noCache: input,
                      cacheRead: undefined,
                      cacheWrite: undefined,
                    },
                    outputTokens: { total: output, text: output, reasoning: undefined },
                  },
                });
                controller.close();
              } catch (error) {
                await settle(true);
                await reader.cancel().catch(() => undefined);
                controller.error(
                  typeof (error as { code?: unknown }).code === "string"
                    ? error
                    : gatewayFailure("gateway_stream_failed"),
                );
              }
            },
            async cancel() {
              await settle(true);
              await reader.cancel().catch(() => undefined);
            },
          });
          return { stream } as V4StreamResult;
        },
      };
      return model;
    },
  };
}
