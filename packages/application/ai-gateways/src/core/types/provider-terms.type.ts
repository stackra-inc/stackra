/**
 * Stackra file contract:
 * Purpose: `ProviderTerms`, what a provider's contract allows, as the product records it: the regions it serves data
 *          from, whether it keeps no prompt or response, whether minors' data may reach it, and the data classes it
 *          may take.
 * Boundary: a type only; product data from the provider's signed terms (a market pack), never written in code.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27, 29 and 34); ADR 0360 (decision 15: data classes).
 */

/** One provider's terms. */
export interface ProviderTerms {
  /** What the terms are for: an upstream model id (`openai/gpt-4o-mini`), an upstream provider (`openai`,
   *  `workers-ai`), or, for a model with no upstream prefix, the driver's key (`remote_step`). */
  readonly provider: string;

  /** The data regions the provider serves from (`eu`, `me`, `us`). */
  readonly regions: readonly string[];

  /** Whether the provider keeps no prompt or response. */
  readonly zeroRetention: boolean;

  /** Whether a minor's data may reach the provider. */
  readonly minors: boolean;

  /** The data classes the provider may take, listed one by one; a class not listed is refused (fail closed). */
  readonly dataClasses: readonly string[];
}
