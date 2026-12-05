/**
 * Stackra file contract:
 * Purpose: `ModelPrice`, one model's price through a gateway: cents per million tokens in and out.
 * Boundary: a type only; rate-card data, never a constant in a driver.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29: integer-cent prices).
 */

/** One model's price. */
export interface ModelPrice {
  /** Cents per million input tokens. */
  readonly inputCentsPerMillion: number;
  /** Cents per million output tokens. */
  readonly outputCentsPerMillion: number;
}
