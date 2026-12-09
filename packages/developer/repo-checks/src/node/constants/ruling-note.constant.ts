/**
 * Stackra file contract:
 * Purpose: `RULING_NOTE`, what a dated ruling note on an ADR page looks like: the words "Ruling note" and the date it
 *          was made (STA-3945).
 * Boundary: data only; read by `checkRetiredTerms`. The backfill script keeps its own copy (it is plain JavaScript) and its
 *           test runs it over this repository, so the two cannot drift unseen.
 * Runtime: node
 * Governing contract: ADR 0547; STA-3945.
 */

/** A ruling note: "Ruling note 2026-12-09". */
export const RULING_NOTE = /Ruling note\s+\d{4}-\d{2}-\d{2}/;
