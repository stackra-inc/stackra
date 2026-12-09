/**
 * Stackra file contract:
 * Purpose: `ErrorRatchetCounts`, sites per rule per member: rule name (`no-raw-throw`) to member directory
 *          (`packages/runtime/queue`) to a count. The committed baseline and a fresh count share this shape.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); STA-3950.
 */

/** Rule name to member directory to the number of sites. */
export type ErrorRatchetCounts = Readonly<Record<string, Readonly<Record<string, number>>>>;
