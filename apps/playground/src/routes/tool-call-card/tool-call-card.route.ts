/**
 * Stackra file contract:
 * Purpose: the tool call card route of @figentra/playground: its path. The page it renders is
 *          `tool-call-card.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); ADR 0538 (decision 44).
 */
import { Route } from "@stackra/navigation";

/** The ToolCallCard page, at `/tool-call-card`. */
export class ToolCallCardRoute extends Route({ path: "/tool-call-card" }) {}
