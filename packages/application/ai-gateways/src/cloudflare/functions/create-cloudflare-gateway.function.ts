/**
 * Stackra file contract:
 * Purpose: `createCloudflareGateway(options)`, the Cloudflare AI Gateway as a `ModelProviderDriver`: each model calls
 *          the gateway's OpenAI-compatible chat endpoint with `fetch` (settled or streamed as server-sent events),
 *          maps the answer to the AI SDK's v4 result and stream parts, and meters every call in whole cents, a stream
 *          cut before its finish included (its output counted from the text that arrived).
 * Boundary: no SDK, only `fetch`; the token comes from the host per call and is sent only in the gateway's auth
 *           header. Text turns only. Nothing is logged; an HTTP failure is a code (`gateway_http_<status>`).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29, 30 and 34); ADR 0100 (decision 14).
 */
import type { ModelProviderDriver } from "@stackra/ai";

import { costCents } from "#cloudflare/functions/cost-cents.function";
import type { CloudflareGatewayOptions } from "#cloudflare/types/cloudflare-gateway-options.type";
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
}

/** About four characters to a token, for a cut stream's output. */
const tokensOf = (text: string): number => Math.ceil(text.length / 4);

/**
 * The Cloudflare AI Gateway.
 *
 * @example
 * const cloudflare = createCloudflareGateway({ accountId, gateway, token: () => secrets.get("cf_ai"), prices, meter });
 */
export function createCloudflareGateway(options: CloudflareGatewayOptions): ModelProviderDriver {
  const provider = options.provider ?? "cloudflare";
  const request = options.fetch ?? globalThis.fetch;
  const url = `${options.baseUrl ?? "https://gateway.ai.cloudflare.com/v1"}/${options.accountId}/${options.gateway}/compat/chat/completions`;

  const post = async (modelId: string, call: V4CallOptions, stream: boolean): Promise<Response> => {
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
    if (!response.ok) throw gatewayFailure(`gateway_http_${response.status}`);
    return response;
  };

  return {
    provider,
    model(modelId, region) {
      const meter = async (inputTokens: number, outputTokens: number, cut: boolean) => {
        await Promise.resolve(
          options.meter({
            provider,
            model: modelId,
            region,
            inputTokens,
            outputTokens,
            costCents: costCents(options.prices[modelId], inputTokens, outputTokens),
            cut,
          }),
        ).catch(() => undefined);
      };
      const model: V4Model = {
        specificationVersion: "v4",
        provider,
        modelId,
        supportedUrls: {},
        async doGenerate(call: V4CallOptions) {
          const answer = (await (await post(modelId, call, false)).json()) as ChatAnswer;
          const text = answer.choices?.[0]?.message?.content ?? "";
          const input = answer.usage?.prompt_tokens ?? 0;
          const output = answer.usage?.completion_tokens ?? tokensOf(text);
          await meter(input, output, false);
          return generatedText(text, input, output);
        },
        async doStream(call: V4CallOptions) {
          const body = (await post(modelId, call, true)).body;
          if (body === null) throw gatewayFailure("gateway_no_body");
          const reader = body.pipeThrough(new TextDecoderStream()).getReader();
          let buffer = "";
          let text = "";
          let isStarted = false;
          let isSettled = false;
          let usage: ChatAnswer["usage"];
          const settle = async (cut: boolean) => {
            if (isSettled) return;
            isSettled = true;
            const input = usage?.prompt_tokens ?? 0;
            await meter(
              input,
              cut ? tokensOf(text) : (usage?.completion_tokens ?? tokensOf(text)),
              cut,
            );
          };
          const stream = new ReadableStream<V4StreamPart>({
            start(controller) {
              controller.enqueue({ type: "stream-start", warnings: [] });
            },
            async pull(controller) {
              try {
                // Read until a part goes out: a chunk carrying only usage or `[DONE]` sends nothing by itself.
                let isSent = false;
                for (;;) {
                  // oxlint-disable-next-line no-await-in-loop -- reason: one read after another, until a part is sent
                  const { done, value } = await reader.read();
                  if (done) break;
                  {
                    buffer = (buffer + value).replaceAll("\r\n", "\n");
                    const events = buffer.split("\n\n");
                    buffer = events.pop() ?? "";
                    for (const event of events) {
                      const data = event
                        .split("\n")
                        .filter((line) => line.startsWith("data:"))
                        .map((line) => line.slice(5).trim())
                        .join("");
                      if (data === "" || data === "[DONE]") continue;
                      const chunk = JSON.parse(data) as ChatAnswer;
                      if (chunk.usage !== undefined) usage = chunk.usage;
                      const delta = chunk.choices?.[0]?.delta?.content ?? "";
                      if (delta === "") continue;
                      if (!isStarted) controller.enqueue({ type: "text-start", id: "t0" });
                      isStarted = true;
                      text += delta;
                      controller.enqueue({ type: "text-delta", id: "t0", delta });
                      isSent = true;
                    }
                    if (isSent) return;
                  }
                }
                if (isStarted) controller.enqueue({ type: "text-end", id: "t0" });
                await settle(false);
                const input = usage?.prompt_tokens;
                const output = usage?.completion_tokens;
                controller.enqueue({
                  type: "finish",
                  finishReason: { unified: "stop", raw: undefined },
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
                controller.error(error);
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
