/**
 * Stackra file contract:
 * Purpose: the props of the `FoldNote`: the small status that says an aside was folded to make room, with Keep open.
 *          It shows for four seconds each time a fold to make room starts, beside what folded.
 * Boundary: types only. The note is web only, as asides fold only on a wide window; on a phone the asides are sheets.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0317; WCAG 2.2 SC 2.2.1 and 4.1.3; STA-3811 (the adaptive asides).
 */

/** Props of the FoldNote. */
export interface FoldNoteContractProps {
  /**
   * True while the aside is folded to make room (`adaptiveAsidesOf`'s `foldedToMakeRoom`); each time it turns true the
   * note shows for four seconds, held while the pointer or focus is on it, and it goes when the aside comes back.
   */
  readonly isShown: boolean;
  /** Keep open: the app pins the aside and opens it again. The note then goes. */
  readonly onKeepOpen: () => void;
}
