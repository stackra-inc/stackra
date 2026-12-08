/**
 * Stackra file contract:
 * Purpose: the page of the record pager route: the generic component page of the registry entry `free/record-pager`.
 * Boundary: one line; the sections, demos and API come from `components/component-page` and `demos/`.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4; ADR 0302 (decision 5); STA-3747.
 */
import { ComponentPage } from "#src/components/component-page";

/** The record pager page. */
export default function Page() {
  return <ComponentPage tier="free" slug="record-pager" />;
}
