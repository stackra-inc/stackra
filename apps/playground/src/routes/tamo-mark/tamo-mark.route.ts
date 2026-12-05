/**
 * Stackra file contract:
 * Purpose: the tamo mark route of @figentra/playground: its path. The page it renders is
 *          `tamo-mark.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); STA-3297 (every built web
 *                     entry has its page).
 */
import { Route } from "@stackra/navigation";

/** The TamoMark page, at `/tamo-mark`. */
export class TamoMarkRoute extends Route({ path: "/tamo-mark" }) {}
