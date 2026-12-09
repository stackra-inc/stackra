/**
 * Stackra file contract:
 * Purpose: the page of the assistant-draft-review route: the generic component page of the registry entry `free/assistant-draft-review`.
 * Boundary: one line; the sections, demos and API come from `components/component-page` and `demos/`.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4; ADR 0302 (decision 5); ADR 0507 (Ask AI: AI slots in the design system).
 */
import { ComponentPage } from "#src/components/component-page";

/** The assistant-draft-review page. */
export default function Page() {
  return <ComponentPage tier="free" slug="assistant-draft-review" />;
}
