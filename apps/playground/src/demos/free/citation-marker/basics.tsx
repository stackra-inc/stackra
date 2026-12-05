/**
 * Stackra file contract:
 * Purpose: the "basics" demo of the web CitationMarker: a fact line with its source number and a line that cites no source.
 * Boundary: a demo with no props: @stackra/ui only, every word from the catalogue. The same file is the preview and
 *           the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0538 (decision 44).
 */
import { CitationMarker, NoSourceMarker, Text, useCatalogueText } from "@stackra/ui/react";

import { MESSAGES } from "#src/constants/messages.constant";
import { CITATION_MARKER_KEYS } from "#src/demos/free/citation-marker/citation-marker-keys.constant";

/** The demo's keys. */
const K = CITATION_MARKER_KEYS.citation_marker.basics;

/** Citation marker: a fact line with its source number and a line that cites no source. */
export default function Basics() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <Text className="grid max-w-xl gap-2">
      <span>
        {t(K.fact)}
        <CitationMarker index={1} title={t(K.board)} href="https://example.com/orders" />
      </span>
      <span>
        {t(K.guess)}
        <NoSourceMarker />
      </span>
    </Text>
  );
}
