/**
 * Stackra file contract:
 * Purpose: the page of the assistant widget route: the generic component page of the cross-module block entry
 *          `free/assistant-widget` (`@stackra/blocks`).
 * Boundary: one line; the sections, demos and API come from `components/component-page` and `demos/`.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4; ADR 0302 (decision 5); ADR 0538 (decision 32).
 */
import { ComponentPage } from "#src/components/component-page";

/** The assistant widget page. */
export default function Page() {
  return <ComponentPage tier="free" slug="assistant-widget" />;
}
