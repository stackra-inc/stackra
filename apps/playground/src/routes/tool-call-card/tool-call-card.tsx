/**
 * Stackra file contract:
 * Purpose: the page of the tool call card route: the generic component page of `free/tool-call-card`.
 * Boundary: one line; the sections, demos and API come from `components/component-page` and `demos/`.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4; ADR 0302 (decision 5); ADR 0538 (decision 44).
 */
import { ComponentPage } from "#src/components/component-page";

/** The tool call card page. */
export default function Page() {
  return <ComponentPage tier="free" slug="tool-call-card" />;
}
