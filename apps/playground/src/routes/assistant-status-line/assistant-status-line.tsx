/**
 * Stackra file contract:
 * Purpose: the page of the assistant-status-line route: the generic component page of the registry entry `free/assistant-status-line`.
 * Boundary: one line; the sections, demos and API come from `components/component-page` and `demos/`.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4; ADR 0302 (decision 5); ADR 0507 (Ask AI: AI slots in the design system).
 */
import { ComponentPage } from "#src/components/component-page";

/** The assistant-status-line page. */
export default function Page() {
  return <ComponentPage tier="free" slug="assistant-status-line" />;
}
