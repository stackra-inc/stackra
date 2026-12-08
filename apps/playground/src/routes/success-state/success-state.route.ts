/**
 * Stackra file contract:
 * Purpose: the success state route of @figentra/playground: its path. The page it renders is
 *          `success-state.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); STA-3747.
 */
import { Route } from "@stackra/navigation";

/** The SuccessState page, at `/success-state`. */
export class SuccessStateRoute extends Route({ path: "/success-state" }) {}
