/**
 * Stackra file contract:
 * Purpose: `FallbackOptions`, what `createFallbackProvider` chains: its own provider key, the providers to try in order
 *          (each with the model it serves), and each provider's breaker.
 * Boundary: a type only; the order and the models are configuration (the route table's fallback), never code.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import type { ModelProviderDriver } from "@stackra/ai";

import type { CircuitBreaker } from "#core/types/circuit-breaker.type";

/** A fallback chain. */
export interface FallbackOptions {
  /** The provider key the chain answers to in route rows. */
  readonly provider: string;

  /** The providers to try, first to last, each with its model id. */
  readonly chain: readonly { readonly driver: ModelProviderDriver; readonly model: string }[];

  /** The breaker of a provider key (one per provider, shared by every chain that uses it). */
  readonly breakers: (provider: string) => CircuitBreaker;
}
