/**
 * Stackra file contract:
 * Purpose: the assistant widget route of @figentra/playground: its path. The page it renders is
 *          `assistant-widget.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); ADR 0538 (decision 32).
 */
import { Route } from "@stackra/navigation";

/** The AssistantWidget page, at `/assistant-widget`. */
export class AssistantWidgetRoute extends Route({ path: "/assistant-widget" }) {}
