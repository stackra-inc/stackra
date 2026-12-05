/**
 * Stackra file contract:
 * Purpose: the page of the skeleton group route: the generic component page of the registry entry `free/skeleton-group`.
 * Boundary: one line; the sections, demos and API come from `components/component-page` and `demos/`.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4; ADR 0302 (decision 5); STA-3297.
 */
import { ComponentPage } from "#src/components/component-page";

/** The skeleton group page. */
export default function Page() {
  return <ComponentPage tier="free" slug="skeleton-group" />;
}
