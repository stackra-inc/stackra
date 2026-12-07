/**
 * Stackra file contract:
 * Purpose: the live cursors route of @figentra/playground: its path. The page it renders is
 *          `cursor-layer.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); STA-3422.
 */
import { Route } from "@stackra/navigation";

/** The CursorLayer page, at `/cursor-layer`. */
export class CursorLayerRoute extends Route({ path: "/cursor-layer" }) {}
