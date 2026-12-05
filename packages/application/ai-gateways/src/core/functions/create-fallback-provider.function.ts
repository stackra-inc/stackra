/**
 * Stackra file contract:
 * Purpose: `createFallbackProvider(options)`, a `ModelProviderDriver` over a chain of providers. Before any call, every
 *          member whose recorded terms do not fit the call (its region, data class, retention and minors) is dropped,
 *          and with none left the call is refused (`no_provider_within_terms`). The call then goes to the first member
 *          whose breaker lets it through and that answers in time; a provider fault moves to the next, in the
 *          configured order. The caller's abort stops the chain at once and counts against no one. A stream falls
 *          back only while opening; once started it is watched by its provider's breaker for its whole life.
 * Boundary: the drivers, models, terms and order are the caller's; the routing that picked this chain is
 *           `routeModel`'s. The last error is thrown when every member failed; it carries a code, never content.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 29: each gateway is a `ModelProviderDriver`; fallback order).
 */
import type { ModelProviderDriver } from "@stackra/ai";

import { checkProviderTerms } from "#core/functions/check-provider-terms.function";
import { gatewayFailure } from "#core/functions/gateway-failure.function";
import { isProviderFault } from "#core/functions/is-provider-fault.function";
import { termsKeysOf } from "#core/functions/terms-key-of.function";
import { watchedStream } from "#core/functions/watched-stream.function";
import type { FallbackOptions } from "#core/types/fallback-options.type";
import type { V4CallOptions } from "#core/types/v4-call-options.type";
import type { V4Model } from "#core/types/v4-model.type";

/** `signal` joined with the caller's own, when it has one. */
const joined = (signal: AbortSignal, outer: AbortSignal | undefined): AbortSignal =>
  outer === undefined ? signal : AbortSignal.any([signal, outer]);

/**
 * A provider that falls back along `options.chain`, within each call's terms.
 *
 * @example
 * const assistant = createFallbackProvider({ provider: "assistant", chain, breakers, terms });
 */
export function createFallbackProvider(options: FallbackOptions): ModelProviderDriver {
  const { termsOf } = options;
  const byProvider = new Map(options.terms.map((each) => [each.provider, each]));
  return {
    provider: options.provider,
    model(_model, region) {
      const members = options.chain.map((entry) => ({
        provider: entry.driver.provider,
        keys: termsKeysOf(entry.driver.provider, entry.model),
        model: entry.driver.model(entry.model, region) as V4Model,
      }));
      const attempt = async <T>(
        call: V4CallOptions,
        run: (model: V4Model, signal: AbortSignal, provider: string) => PromiseLike<T>,
      ): Promise<T> => {
        const request = termsOf(call, region);
        const fit = members.filter((each) => {
          // The most specific recorded terms win: the upstream model, then its upstream provider.
          const terms = each.keys
            .map((key) => byProvider.get(key))
            .find((found) => found !== undefined);
          return terms !== undefined && checkProviderTerms(terms, request).ok;
        });
        if (fit.length === 0) throw gatewayFailure("no_provider_within_terms", false);
        let last: unknown = gatewayFailure("no_provider", false);
        for (const each of fit) {
          if (call.abortSignal?.aborted === true) throw gatewayFailure("aborted", false);
          try {
            // oxlint-disable-next-line no-await-in-loop -- reason: providers are tried one after another, in order
            return await options
              .breakers(each.provider)
              .run(
                (signal) => Promise.resolve(run(each.model, signal, each.provider)),
                call.abortSignal,
              );
          } catch (error) {
            // The caller's abort, or a turn no provider could take, ends the chain: nothing to fall back to.
            if (
              !isProviderFault(error, call.abortSignal) &&
              (error as { code?: string }).code !== "circuit_open"
            )
              throw error;
            last = error;
          }
        }
        throw last;
      };
      const model: V4Model = {
        specificationVersion: "v4",
        provider: options.provider,
        modelId: members.map((each) => each.model.modelId).join("|"),
        supportedUrls: {},
        doGenerate: (call: V4CallOptions) =>
          attempt(call, (each, signal) =>
            each.doGenerate({ ...call, abortSignal: joined(signal, call.abortSignal) }),
          ),
        doStream: (call: V4CallOptions) =>
          attempt(call, async (each, signal, provider) => {
            const opened = await each.doStream({
              ...call,
              abortSignal: joined(signal, call.abortSignal),
            });
            return {
              ...opened,
              stream: watchedStream(opened.stream, options.breakers(provider), call.abortSignal),
            };
          }),
      };
      return model;
    },
  };
}
