/**
 * Stackra file contract:
 * Purpose: `withTermsFacts(model, facts)`, a model whose every call carries the server's terms facts in
 *          `providerOptions.stackra_server`, replacing whatever a call put there, so a fallback chain checks each
 *          member against facts a client cannot set (`termsRequestOf` reads them, and lets the call-level
 *          `providerOptions.stackra` only make them stricter).
 * Boundary: wraps `doGenerate` and `doStream`; nothing else changes.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 29).
 */
import type { TermsFacts } from "#core/types/terms-facts.type";
import type { V4CallOptions } from "#core/types/v4-call-options.type";
import type { V4Model } from "#core/types/v4-model.type";

/**
 * `model` bound to `facts`.
 *
 * @example
 * return withTermsFacts(chain.model("default", region) as V4Model, await termsFactsOf({ actor, scope, ... }));
 */
export function withTermsFacts(model: V4Model, facts: TermsFacts): V4Model {
  const bound = (call: V4CallOptions): V4CallOptions => ({
    ...call,
    providerOptions: {
      ...call.providerOptions,
      stackra_server: {
        minor: facts.minor,
        zeroRetention: facts.zeroRetention,
        ...(facts.dataClass === undefined ? {} : { dataClass: facts.dataClass }),
      },
    },
  });
  return {
    ...model,
    doGenerate: (call: V4CallOptions) => model.doGenerate(bound(call)),
    doStream: (call: V4CallOptions) => model.doStream(bound(call)),
  };
}
