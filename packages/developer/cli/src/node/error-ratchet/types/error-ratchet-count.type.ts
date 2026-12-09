/**
 * Stackra file contract:
 * Purpose: `ErrorRatchetCount`, what one error-ratchet count returns: the counts per rule and member, or why oxlint
 *          gave none (`failed`). `countErrorSites` returns `undefined` instead when oxlint or the house plugin is not
 *          installed.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); STA-3950.
 */
import type { ErrorRatchetCounts } from "#node/error-ratchet/types/error-ratchet-counts.type";

/** The counts of one run, or the reason the run gave none. */
export type ErrorRatchetCount =
  | { readonly counts: ErrorRatchetCounts }
  | { readonly failed: string };
