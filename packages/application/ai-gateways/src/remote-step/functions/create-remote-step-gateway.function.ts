/**
 * Stackra file contract:
 * Purpose: `createRemoteStepGateway(options)`, a `ModelProviderDriver` whose models run each step on a remote worker:
 *          the step is POSTed with a fresh nonce and signed (the request label, the key id, the method, the path, the
 *          time, the nonce and the body hash); the answer is accepted only when it is signed under the answer label
 *          over the same key, method, path and nonce and its own body, within the clock skew, has the right shape, and
 *          its nonce was never accepted before. A stream is the settled answer streamed.
 * Boundary: `fetch` and Web Crypto only; nothing is logged, and a refusal is a code (`bad_signature`, `bad_answer`,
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
import { isStepAnswer } from "#remote-step/functions/is-step-answer.function";
import { isStepSigned } from "#remote-step/functions/is-step-signed.function";
import { memoryClaim } from "#remote-step/functions/memory-claim.function";
import { stepSignature } from "#remote-step/functions/step-signature.function";
import type { RemoteStep } from "#remote-step/types/remote-step.type";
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
  const claim = options.claim ?? memoryClaim(now);
  const path = new URL(options.url).pathname;
  return {
    provider,
    model(modelId, region) {
      const doGenerate = async (call: V4CallOptions) => {
        if ((call.tools?.length ?? 0) > 0) throw gatewayFailure("tools_not_supported", false);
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
        const nonce = [...globalThis.crypto.getRandomValues(new Uint8Array(16))]
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");
        const signing = { kid: options.kid, method: "POST", path, nonce };
        const response = await request(options.url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            [REMOTE_STEP_WIRE.kidHeader]: options.kid,
            [REMOTE_STEP_WIRE.timeHeader]: time,
            [REMOTE_STEP_WIRE.nonceHeader]: nonce,
            [REMOTE_STEP_WIRE.signatureHeader]: await stepSignature(options.key, {
              ...signing,
              label: REMOTE_STEP_WIRE.requestLabel,
              time,
              body,
            }),
          },
          body,
          ...(call.abortSignal === undefined ? {} : { signal: call.abortSignal }),
        });
        if (!response.ok)
          throw gatewayFailure(
            `gateway_http_${response.status}`,
            response.status >= 500 || response.status === 429,
          );
        const text = await response.text();
        if (text.length > REMOTE_STEP_WIRE.maxBodyBytes) throw gatewayFailure("bad_answer");
        const isGenuine =
          response.headers.get(REMOTE_STEP_WIRE.kidHeader) === options.kid &&
          response.headers.get(REMOTE_STEP_WIRE.nonceHeader) === nonce &&
          (await isStepSigned(
            options.key,
            {
              ...signing,
              label: REMOTE_STEP_WIRE.answerLabel,
              time: response.headers.get(REMOTE_STEP_WIRE.timeHeader) ?? "",
              body: text,
            },
            response.headers.get(REMOTE_STEP_WIRE.signatureHeader),
            now(),
          ));
        if (!isGenuine) throw gatewayFailure("bad_signature");
        if (!(await claim(`step-answer:${nonce}`, 2 * REMOTE_STEP_WIRE.skewSeconds)))
          throw gatewayFailure("bad_signature");
        let answer: unknown;
        try {
          answer = JSON.parse(text);
        } catch {
          throw gatewayFailure("bad_answer");
        }
        if (!isStepAnswer(answer)) throw gatewayFailure("bad_answer");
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
