/**
 * Stackra file contract:
 * Purpose: `ViewerStackWords`, what `useViewerStack` returns: the avatars' accessible name and the visible counts
 *          ("5 viewing · 1 editing").
 * Boundary: types only; internal to the shared React layer, which the web and native ViewerStack use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3799.
 */

/** The ViewerStack's words. */
export interface ViewerStackWords {
  /** The avatars' accessible name: the caller's, or the catalogue's "Also viewing". */
  readonly label: string;
  /** How many are here, and how many of them are editing when any are: "5 viewing · 1 editing". */
  readonly counts: string;
}
