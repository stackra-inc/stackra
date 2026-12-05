/**
 * Stackra file contract:
 * Purpose: `createRemoteStepGateway(options)`, a `ModelProviderDriver` whose models run each step on a remote worker:
 *          the step (model, region, prompt, limits) is POSTed signed with HMAC and a key id, and the answer is
 *          accepted only when its own signature verifies with the same key and its time is within the skew; a
 *          stream is the settled answer streamed.
 * Boundary: `fetch` and Web Crypto only; nothing is logged, and a refusal is a code (`bad_signature`,
 *           `gateway_http_<status>`). The worker side is `createRemoteStepHandler`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29: `./remote-step`, a `ModelProviderDriver` over a step socket).
 */
import type { ModelProviderDriver } from "@stackra/ai";

import { gatewayFailure } from "#core/functions/gateway-failure.function";
import { generatedText } from "#core/functions/generated-text.function";
import { plainMessages } from "#core/functions/plain-messages.function";
import { streamOfResult } from "#core/functions/stream-of-result.function";
import type { V4CallOptions } from "#core/types/v4-call-options.type";
import type { V4Model } from "#core/types/v4-model.type";
import { REMOTE_STEP_WIRE } from "#remote-step/constants/remote-step-wire.constant";
import { isStepSigned } from "#remote-step/functions/is-step-signed.function";
import { stepSignature } from "#remote-step/functions/step-signature.function";
import type { RemoteStep } from "#remote-step/types/remote-step.type";
import type { RemoteStepAnswer } from "#remote-step/types/remote-step-answer.type";
import type { RemoteStepGatewayOptions } from "#remote-step/types/remote-step-gateway-options.type";

/**
 * A remote step gateway.
 *
 * @example
 * const remote = createRemoteStepGateway({ url: "https://steps.example.com/run", kid: "k1", key });
 */
export function createRemoteStepGateway(options: RemoteStepGatewayOptions): ModelProviderDriver {
  const provider = options.provider ?? "remote_step";
  const request = options.fetch ?? globalThis.fetch;
  const now = options.now ?? Date.now;
  return {
    provider,
    model(modelId, region) {
      const doGenerate = async (call: V4CallOptions) => {
        const step: RemoteStep = {
          v: 1,
          model: modelId,
          region,
          messages: plainMessages(call.prompt),
          ...(call.maxOutputTokens === undefined ? {} : { maxOutputTokens: call.maxOutputTokens }),
          ...(call.temperature === undefined ? {} : { temperature: call.temperature }),
        };
        const body = JSON.stringify(step);
        const time = String(Math.floor(now() / 1000));
        const response = await request(options.url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            [REMOTE_STEP_WIRE.kidHeader]: options.kid,
            [REMOTE_STEP_WIRE.timeHeader]: time,
            [REMOTE_STEP_WIRE.signatureHeader]: await stepSignature(options.key, time, body),
          },
          body,
          ...(call.abortSignal === undefined ? {} : { signal: call.abortSignal }),
        });
        if (!response.ok) throw gatewayFailure(`gateway_http_${response.status}`);
        const text = await response.text();
        if (
          response.headers.get(REMOTE_STEP_WIRE.kidHeader) !== options.kid ||
          !(await isStepSigned(options.key, response.headers, text, now()))
        )
          throw gatewayFailure("bad_signature");
        const answer = JSON.parse(text) as RemoteStepAnswer;
        return generatedText(answer.text, answer.inputTokens, answer.outputTokens);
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
