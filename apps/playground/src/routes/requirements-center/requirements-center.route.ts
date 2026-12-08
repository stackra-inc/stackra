/**
 * Stackra file contract:
 * Purpose: the requirements center route of @figentra/playground: its path. The page it renders is
 *          `requirements-center.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); STA-3735.
 */
import { Route } from "@stackra/navigation";

/** The RequirementsCenter page, at `/requirements-center`. */
export class RequirementsCenterRoute extends Route({ path: "/requirements-center" }) {}
