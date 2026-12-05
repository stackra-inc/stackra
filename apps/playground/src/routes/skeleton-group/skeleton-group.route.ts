/**
 * Stackra file contract:
 * Purpose: the skeleton group route of @figentra/playground: its path. The page it renders is
 *          `skeleton-group.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); STA-3297 (every built web
 *                     entry has its page).
 */
import { Route } from "@stackra/navigation";

/** The SkeletonGroup page, at `/skeleton-group`. */
export class SkeletonGroupRoute extends Route({ path: "/skeleton-group" }) {}
