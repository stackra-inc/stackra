/**
 * Stackra file contract:
 * Purpose: the assistant ask box route of @figentra/playground: its path. The page it renders is `assistant-ask-box.tsx` beside it (ADR 0294
 *          decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); ADR 0507 (Ask AI: AI slots in the design system).
 */
import { Route } from "@stackra/navigation";

/** The assistant ask box page, at `/assistant-ask-box`. */
export class AssistantAskBoxRoute extends Route({ path: "/assistant-ask-box" }) {}
