/**
 * Stackra file contract:
 * Purpose: `createFallbackProvider(options)`, a `ModelProviderDriver` over a chain of providers: each call goes to the
 *          first provider whose breaker lets it through and that answers in time; a refused, failed or timed-out call
 *          moves to the next, in the configured order. A stream falls back only while opening: once a stream has
 *          started, its provider owns it.
 * Boundary: the drivers, models and order are the caller's; the routing that picked this chain is `routeModel`'s. The
 *           last error is thrown when every provider failed; it carries a code, never content.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29: each gateway is a `ModelProviderDriver`; fallback order).
 */
import type { ModelProviderDriver } from "@stackra/ai";

import { gatewayFailure } from "#core/functions/gateway-failure.function";
import type { FallbackOptions } from "#core/types/fallback-options.type";
import type { V4CallOptions } from "#core/types/v4-call-options.type";
import type { V4Model } from "#core/types/v4-model.type";

/** `signal` joined with the caller's own, when it has one. */
const joined = (signal: AbortSignal, outer: AbortSignal | undefined): AbortSignal =>
  outer === undefined ? signal : AbortSignal.any([signal, outer]);

/**
 * A provider that falls back along `options.chain`.
 *
 * @example
 * const assistant = createFallbackProvider({ provider: "assistant", chain: [{ driver: cloudflare, model }, ...], breakers });
 */
export function createFallbackProvider(options: FallbackOptions): ModelProviderDriver {
  return {
    provider: options.provider,
    model(_model, region) {
      const models = options.chain.map((entry) => ({
        provider: entry.driver.provider,
        model: entry.driver.model(entry.model, region) as V4Model,
      }));
      const attempt = async <T>(call: (model: V4Model, signal: AbortSignal) => PromiseLike<T>) => {
        let last: unknown = gatewayFailure("no_provider");
        for (const each of models) {
          try {
            // oxlint-disable-next-line no-await-in-loop -- reason: providers are tried one after another, in order
            return await options
              .breakers(each.provider)
              .run((signal) => Promise.resolve(call(each.model, signal)));
          } catch (error) {
            last = error;
          }
        }
        throw last;
      };
      const model: V4Model = {
        specificationVersion: "v4",
        provider: options.provider,
        modelId: models.map((each) => each.model.modelId).join("|"),
        supportedUrls: {},
        doGenerate: (call: V4CallOptions) =>
          attempt((each, signal) =>
            each.doGenerate({ ...call, abortSignal: joined(signal, call.abortSignal) }),
          ),
        doStream: (call: V4CallOptions) =>
          attempt((each, signal) =>
            each.doStream({ ...call, abortSignal: joined(signal, call.abortSignal) }),
          ),
      };
      return model;
    },
  };
}
