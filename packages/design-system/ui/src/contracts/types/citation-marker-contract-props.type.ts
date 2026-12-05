/**
 * Stackra file contract:
 * Purpose: the props every runtime's `CitationMarker` takes: the source's number in the answer, its title, and where
 *          it leads (a link, or a press the host handles).
 * Boundary: types only. The number is the source's place in the answer's `Sources` list, counted from 1, so the marker
 *           and the list agree (STA-3053).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 44); STA-3053 (source numbers).
 */

/** Props shared by the web and native `CitationMarker`. */
export interface CitationMarkerContractProps {
  /** The source's number, counted from 1. */
  readonly index: number;
  /** The source's title, read with the number. */
  readonly title?: string | undefined;
  /** Where the source is; the marker is then a link that opens it in a new tab. */
  readonly href?: string | undefined;
  /** Called when the marker is pressed, for a source the host shows itself; ignored with `href`. */
  readonly onPress?: (() => void) | undefined;
}
