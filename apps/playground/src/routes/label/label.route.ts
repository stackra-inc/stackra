/**
 * Stackra file contract:
 * Purpose: the label route of @figentra/playground: its path. The page it renders is
 *          `label.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); STA-3297 (every built web
 *                     entry has its page).
 */
import { Route } from "@stackra/navigation";

/** The Label page, at `/label`. */
export class LabelRoute extends Route({ path: "/label" }) {}
