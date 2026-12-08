/**
 * Stackra file contract:
 * Purpose: `PagerPosition`, where one record sits in the order a list shows right now: its place from 1, how many
 *          records the list shows, and the ids either side of it.
 * Boundary: a type only; `pagerPositionOf` works it out and the record pager draws it.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3747 (plan S4, owner approval 2026-12-08).
 */

/** One record's place in a list's current order. */
export interface PagerPosition {
  /** The record's place in the list, counted from 1. */
  readonly index: number;
  /** How many records the list shows now. */
  readonly total: number;
  /** The id of the record before it; absent for the first record. */
  readonly previousId?: string | undefined;
  /** The id of the record after it; absent for the last record. */
  readonly nextId?: string | undefined;
}
