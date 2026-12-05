/**
 * Stackra file contract:
 * Purpose: the citation marker route of @figentra/playground: its path. The page it renders is
 *          `citation-marker.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); ADR 0538 (decision 44).
 */
import { Route } from "@stackra/navigation";

/** The CitationMarker page, at `/citation-marker`. */
export class CitationMarkerRoute extends Route({ path: "/citation-marker" }) {}
