/**
 * Stackra file contract:
 * Purpose: the props every runtime's `NoSourceMarker` takes: the marker's words and the line read with it.
 * Boundary: types only. The marker says a fact line cites no source, so the reader checks it (STA-3053); both words
 *           default to the catalogue's.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 44); STA-3053 (the "No source" marker).
 */

/** Props shared by the web and native `NoSourceMarker`. */
export interface NoSourceMarkerContractProps {
  /** The visible words. Defaults to the catalogue's "No source". */
  readonly label?: string | undefined;
  /** The line read with it. Defaults to the catalogue's "This line cites no source…". */
  readonly description?: string | undefined;
}
