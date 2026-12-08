/**
 * Stackra file contract:
 * Purpose: `FOLD_NOTE_MS`, how long a FoldNote shows after an aside was folded to make room.
 * Boundary: data only.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: the same timing everywhere); STA-3811 (the adaptive asides, owner
 *          2026-12-08: four seconds, once per fold).
 */

/** Four seconds: long enough to read the note and reach Keep open, short enough not to linger. */
// oxlint-disable-next-line stackra/no-literal-duration -- a dwell before the note goes, not motion
export const FOLD_NOTE_MS = 4000;
