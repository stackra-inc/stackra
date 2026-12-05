/**
 * Stackra file contract:
 * Purpose: `FallbackOptions`, what `createFallbackProvider` chains: its own provider key, the providers to try in order
 *          (each with the model it serves), each provider's breaker, every member's recorded terms, and how a call's
 *          terms request is read.
 * Boundary: a type only; the order, the models and the terms are configuration, never code. `termsOf` reads the
 *           call's facts the host put in `providerOptions.stackra` (`dataClass`, `minor`, `zeroRetention`); a fact it
 *           cannot read is taken at its strictest (a minor, zero retention, an unknown class that every provider
 *           refuses).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 29).
 */
import type { ModelProviderDriver } from "@stackra/ai";

import type { CircuitBreaker } from "#core/types/circuit-breaker.type";
import type { ProviderTerms } from "#core/types/provider-terms.type";
import type { TermsRequest } from "#core/types/terms-request.type";
import type { V4CallOptions } from "#core/types/v4-call-options.type";

/** A fallback chain. */
export interface FallbackOptions {
  /** The provider key the chain answers to in route rows. */
  readonly provider: string;

  /** The providers to try, first to last, each with its model id. */
  readonly chain: readonly { readonly driver: ModelProviderDriver; readonly model: string }[];

  /** The breaker of a provider key (one per provider, shared by every chain that uses it). */
  readonly breakers: (provider: string) => CircuitBreaker;

  /** Every member's recorded terms; a member with none is never called. */
  readonly terms: readonly ProviderTerms[];

  /** The terms request of one call in `region`; read from `providerOptions.stackra` when absent. */
  readonly termsOf?: ((call: V4CallOptions, region: string) => TermsRequest) | undefined;
}
