/**
 * Stackra file contract:
 * Purpose: `createMockGateway(options)`, the scripted gateway: a `ModelProviderDriver` whose models answer each prompt
 *          with the script's text, settled or streamed, with token counts estimated from the text (four characters a
 *          token), so routing, breakers, fallback and metering run offline.
 * Boundary: no network, no provider; for tests, evals and demos (ADR 0538 decision 39). It honours the call's abort
 *           signal before answering.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29 and 39).
 */
import type { ModelProviderDriver } from "@stackra/ai";

import { gatewayFailure } from "#core/functions/gateway-failure.function";
import { generatedText } from "#core/functions/generated-text.function";
import { plainMessages } from "#core/functions/plain-messages.function";
import { streamOfResult } from "#core/functions/stream-of-result.function";
import type { V4CallOptions } from "#core/types/v4-call-options.type";
import type { V4Model } from "#core/types/v4-model.type";
import type { MockGatewayOptions } from "#mock/types/mock-gateway-options.type";

/** About four characters to a token. */
const tokensOf = (text: string): number => Math.ceil(text.length / 4);

/**
 * A scripted gateway.
 *
 * @example
 * const mock = createMockGateway({ answer: (messages) => `You said: ${messages.at(-1)?.content}` });
 */
export function createMockGateway(options: MockGatewayOptions): ModelProviderDriver {
  const provider = options.provider ?? "mock";
  return {
    provider,
    model(modelId) {
      const doGenerate = async (call: V4CallOptions) => {
        if (call.abortSignal?.aborted === true) throw gatewayFailure("aborted");
        const messages = plainMessages(call.prompt);
        const text = await options.answer(messages, modelId);
        return generatedText(
          text,
          tokensOf(messages.map((each) => each.content).join("")),
          tokensOf(text),
        );
      };
      const model: V4Model = {
        specificationVersion: "v4",
        provider,
        modelId,
        supportedUrls: {},
        doGenerate,
        doStream: async (call: V4CallOptions) => streamOfResult(await doGenerate(call)),
      };
      return model;
    },
  };
}
