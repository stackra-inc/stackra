/**
 * Stackra file contract:
 * Purpose: the page of the router provider route: the generic component page of the registry entry `free/router-provider`.
 * Boundary: one line; the sections, demos and API come from `components/component-page` and `demos/`.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4; ADR 0302 (decision 5); STA-3297.
 */
import { ComponentPage } from "#src/components/component-page";

/** The router provider page. */
export default function Page() {
  return <ComponentPage tier="free" slug="router-provider" />;
}
