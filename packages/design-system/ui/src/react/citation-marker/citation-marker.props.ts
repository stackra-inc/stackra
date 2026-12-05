/**
 * Stackra file contract:
 * Purpose: `CitationMarkerProps`, the props of the web `CitationMarker` in `citation-marker.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 44).
 */
import type { CitationMarkerContractProps } from "#contracts/types/citation-marker-contract-props.type";

/** Props of the web CitationMarker: the shared contract plus a class for its root. */
export type CitationMarkerProps = CitationMarkerContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};
