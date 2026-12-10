/**
 * Stackra file contract:
 * Purpose: the migration-only single token (`TURBO_CACHE_TOKEN`, the value pull requests also hold) once checked: it
 *          lives in its own namespace (`TURBO_CACHE_LEGACY_NAMESPACE`, `pr`) and may write only before the cutover
 *          (`TURBO_CACHE_LEGACY_WRITES_UNTIL`); after it, it reads only (STA-3969).
 * Boundary: a type only.
 * Runtime: worker
 * Governing contract: ADR 0026 (amendment 2026-12-09: scoped tokens, the migration).
 */

/** The legacy token and its fixed scope. */
export interface TurboCacheLegacyToken {
  /** The token in the clear, as the Worker secret holds it. */
  readonly token: string;
  /** Its namespace; never one a trusted reader uses. */
  readonly namespace: string;
  /** The cutover, in epoch milliseconds: before it the token may write, from it on it reads only. */
  readonly writesUntil: number;
}
