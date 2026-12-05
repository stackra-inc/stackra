/**
 * Stackra file contract:
 * Purpose: the field error route of @figentra/playground: its path. The page it renders is
 *          `field-error.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); STA-3297 (every built web
 *                     entry has its page).
 */
import { Route } from "@stackra/navigation";

/** The FieldError page, at `/field-error`. */
export class FieldErrorRoute extends Route({ path: "/field-error" }) {}
