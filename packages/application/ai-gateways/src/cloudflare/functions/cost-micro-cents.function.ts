/**
 * Stackra file contract:
 * Purpose: `costMicroCents(price, inputTokens, outputTokens)`, a call's price in millionths of a cent, exact: the rate
 *          card's cents per million tokens times the tokens, so many small calls never add up to more than their real
 *          cost. The host rounds only when it reports or bills.
 * Boundary: pure; integers out for integer prices, 0 with no price.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29 and 34).
 */
import type { ModelPrice } from "#cloudflare/types/model-price.type";

/**
 * The cost in millionths of a cent.
 *
 * @example
 * costMicroCents({ inputCentsPerMillion: 15, outputCentsPerMillion: 60 }, 1000, 500); // 45_000 (0.045 cents)
 */
export function costMicroCents(
  price: ModelPrice | undefined,
  inputTokens: number,
  outputTokens: number,
): number {
  if (price === undefined) return 0;
  return inputTokens * price.inputCentsPerMillion + outputTokens * price.outputCentsPerMillion;
}
