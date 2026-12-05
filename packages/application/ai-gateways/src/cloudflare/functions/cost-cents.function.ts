/**
 * Stackra file contract:
 * Purpose: `costCents(price, inputTokens, outputTokens)`, a call's price in whole cents, rounded up, from the rate
 *          card's cents per million tokens; 0 with no price.
 * Boundary: pure; integers out, so no fraction of a cent drifts between the meter and the bill.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29: integer-cent prices).
 */
import type { ModelPrice } from "#cloudflare/types/model-price.type";

/**
 * The cost in whole cents.
 *
 * @example
 * costCents({ inputCentsPerMillion: 15, outputCentsPerMillion: 60 }, 1000, 500); // 1
 */
export function costCents(
  price: ModelPrice | undefined,
  inputTokens: number,
  outputTokens: number,
): number {
  if (price === undefined) return 0;
  return Math.ceil(
    (inputTokens * price.inputCentsPerMillion + outputTokens * price.outputCentsPerMillion) /
      1_000_000,
  );
}
