/**
 * Stackra file contract:
 * Purpose: the page of the citation marker route: the generic component page of `free/citation-marker`.
 * Boundary: one line; the sections, demos and API come from `components/component-page` and `demos/`.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4; ADR 0302 (decision 5); ADR 0538 (decision 44).
 */
import { ComponentPage } from "#src/components/component-page";

/** The citation marker page. */
export default function Page() {
  return <ComponentPage tier="free" slug="citation-marker" />;
}
