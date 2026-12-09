/**
 * Stackra file contract:
 * Purpose: `appServicesModel(config, tier)`, an AI SDK v4 language model that answers through the hosting platform's
 *          app-services AI route (`POST <appServicesUrl>/api/app-services/ai/generate`): the platform picks the model
 *          for the tier (the platform's current Claude models, for example), holds the key, meters the call in the
 *          owner's credits and streams the answer back. `doStream` hands the stream on as it comes; `doGenerate`
 *          reads it to the end.
 * Boundary: `outboundFetch` and Web Streams only, so it runs on workerd. It sends no credential:
 *           the platform adds the app's identity outside the app. Only the wait for the answer's headers is bounded
 *           (`appServicesTimeoutMs`, 60 seconds by default: a model may think for a while before its first token,
 *           so this one is longer than the 10 second default of an ordinary call), joined with the caller's
 *           `abortSignal`; a streamed answer may run longer. A call is sent once (a retry could bill twice). An
 *           empty `appServicesUrl` is `LoadSettingError` before any call. A failed call is `APICallError` with the
 *           route's status and error code only (never the prompt or the answer body), retryable for an outage, 408,
 *           409, 429 and 5xx as the AI SDK decides; 402 (the owner's cap) is not retried. In `doGenerate` an error
 *           part ends the call as `APICallError`, not retried, so a failed answer is never billed twice. The agent
 *           runtime stores a run such an error ends as its `ModelRefusal` (`modelRefusalOf`: `provider_unavailable`
 *           or `provider_refused`), never as a bare `error`.
 * Runtime: isomorphic
 * Governing contract: ADR 0156 (decision 2: provider drivers); ADR 0155 (no hosted gateway of our own: the hosting
 *                     platform's route is the app's provider); STA-3635 (P5, S13: the app-services model driver); STA-3962;
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: the call goes through `outboundFetch`).
 */
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { outboundFetch, RequestTimedOutError } from "@stackra/transport";
import { APICallError, LoadSettingError } from "ai";

import type { AiConfig } from "#config/ai.config";
import { APP_SERVICES_AI_PATH } from "#core/constants/app-services-ai-path.constant";
import { appServicesRequest } from "#core/functions/app-services-request.function";
import { readAppServicesStream } from "#core/functions/read-app-services-stream.function";
import type { LanguageModelV4 } from "#core/types/language-model-v4.type";
import type { LanguageModelV4CallOptions } from "#core/types/language-model-v4-call-options.type";
import type { LanguageModelV4GenerateResult } from "#core/types/language-model-v4-generate-result.type";
import type { LanguageModelV4StreamPart } from "#core/types/language-model-v4-stream-part.type";

/** The provider key of the model. */
const PROVIDER = "app_services";

/** The response headers as a plain record. */
const headersOf = (response: Response): Record<string, string> => {
  const headers: Record<string, string> = {};
  response.headers.forEach((value, name) => {
    headers[name] = value;
  });
  return headers;
};

/** The route's error code in an error answer (`{ error: { code } }`), when it names one. */
const errorCodeOf = async (response: Response): Promise<string | undefined> => {
  const payload: unknown = await response.json().catch(() => undefined);
  const code = (payload as { error?: { code?: unknown } } | undefined)?.error?.code;
  return typeof code === "string" && code.length > 0 ? code : undefined;
};

/**
 * Posts the call and answers the open response.
 *
 * @throws APICallError when the platform does not start answering in time, cannot be reached, or refuses the call.
 */
async function post(
  url: string,
  tier: string,
  body: unknown,
  options: LanguageModelV4CallOptions,
  timeoutMs: number,
): Promise<Response> {
  // What the error carries about the request: the tier only, never the prompt.
  const requestBodyValues = { tier };
  const extra = Object.fromEntries(
    Object.entries(options.headers ?? {}).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );
  let response: Response;
  try {
    response = await outboundFetch(url, {
      name: "ai.app_services_model",
      // The configured wait for the answer's headers, as the `Duration` outboundFetch takes.
      timeout: Duration.parse(`${timeoutMs}ms`),
      // Once: a repeated generate call could be billed twice.
      attempts: 1,
      method: "POST",
      headers: {
        ...extra,
        accept: "text/event-stream",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      // The caller's cancellation; outboundFetch combines it with the timeout.
      ...(options.abortSignal === undefined ? {} : { signal: options.abortSignal }),
    });
  } catch (error) {
    // The caller's own abort is theirs to see as it is.
    if (options.abortSignal?.aborted === true) throw error;
    throw new APICallError({
      message: isRefusal(error, RequestTimedOutError)
        ? "The app-services AI route did not start answering in time"
        : "The app-services AI route could not be reached",
      url,
      requestBodyValues,
      cause: error,
      isRetryable: true,
    });
  }
  if (!response.ok || response.body === null) {
    const code = response.ok ? "empty_answer" : await errorCodeOf(response);
    throw new APICallError({
      message: `The app-services AI route answered ${response.status}${code === undefined ? "" : ` (${code})`}`,
      url,
      requestBodyValues,
      statusCode: response.status,
      responseHeaders: headersOf(response),
      ...(code === undefined ? {} : { data: { code } }),
    });
  }
  return response;
}

/**
 * The language model for `tier` through the platform.
 *
 * @param config - the AI configuration: the base address and the wait for the answer to start.
 * @param tier - the platform's model tier from the route row (`fast`, `smart`).
 * @example
 * const { text } = await generateText({ model: appServicesModel(config, "fast"), prompt: "Hello" });
 */
export function appServicesModel(config: AiConfig, tier: string): LanguageModelV4 {
  /** The route's address, or a `LoadSettingError` when no base address is set. */
  const urlOf = (): string => {
    const base = config.appServicesUrl.replace(/\/+$/, "");
    if (base === "")
      throw new LoadSettingError({
        message:
          "AiConfig.appServicesUrl is not set, so the app-services model has no platform to call",
      });
    return `${base}${APP_SERVICES_AI_PATH}`;
  };

  /** One streamed call. */
  const doStream = async (options: LanguageModelV4CallOptions) => {
    const url = urlOf();
    const { body, warnings } = appServicesRequest(tier, options);
    const response = await post(url, tier, body, options, config.appServicesTimeoutMs);
    return {
      stream: readAppServicesStream(response.body as ReadableStream<Uint8Array>, {
        warnings,
        includeRaw: options.includeRawChunks === true,
        abortSignal: options.abortSignal,
      }),
      request: { body: { tier } },
      response: { headers: headersOf(response) },
    };
  };

  /** One call read to its end. */
  const doGenerate = async (
    options: LanguageModelV4CallOptions,
  ): Promise<LanguageModelV4GenerateResult> => {
    const url = urlOf();
    const { stream, response } = await doStream(options);
    const content: LanguageModelV4GenerateResult["content"] = [];
    const open = new Map<string, { type: "text" | "reasoning"; text: string }>();
    let warnings: LanguageModelV4GenerateResult["warnings"] = [];
    let finish: Extract<LanguageModelV4StreamPart, { type: "finish" }> | undefined;
    let id: string | undefined;
    const reader = stream.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      switch (value.type) {
        case "stream-start": {
          warnings = value.warnings;
          break;
        }
        case "response-metadata": {
          id = value.id;
          break;
        }
        case "text-start":
        case "reasoning-start": {
          open.set(value.id, {
            type: value.type === "text-start" ? "text" : "reasoning",
            text: "",
          });
          break;
        }
        case "text-delta":
        case "reasoning-delta": {
          const block = open.get(value.id);
          if (block !== undefined) block.text += value.delta;
          break;
        }
        case "text-end":
        case "reasoning-end": {
          const block = open.get(value.id);
          open.delete(value.id);
          if (block !== undefined && block.text !== "")
            content.push({ type: block.type, text: block.text });
          break;
        }
        case "error": {
          await reader.cancel().catch(() => undefined);
          throw new APICallError({
            message: `The app-services AI answer failed: ${String(value.error)}`,
            url,
            requestBodyValues: { tier },
            isRetryable: false,
          });
        }
        case "finish": {
          finish = value;
          break;
        }
        default: {
          break;
        }
      }
    }
    // A block the answer never closed still counts: the stream ended, so it is all there is.
    for (const block of open.values())
      if (block.text !== "") content.push({ type: block.type, text: block.text });
    return {
      content,
      finishReason: finish?.finishReason ?? { unified: "other", raw: undefined },
      usage: finish?.usage ?? {
        inputTokens: {
          total: undefined,
          noCache: undefined,
          cacheRead: undefined,
          cacheWrite: undefined,
        },
        outputTokens: { total: undefined, text: undefined, reasoning: undefined },
      },
      ...(finish?.providerMetadata === undefined
        ? {}
        : { providerMetadata: finish.providerMetadata }),
      warnings,
      request: { body: { tier } },
      response: { ...(id === undefined ? {} : { id }), ...response },
    };
  };

  return {
    specificationVersion: "v4",
    provider: PROVIDER,
    modelId: tier,
    supportedUrls: {},
    doGenerate,
    doStream,
  };
}
