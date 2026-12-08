/**
 * Stackra file contract:
 * Purpose: the record pager route of @figentra/playground: its path. The page it renders is
 *          `record-pager.tsx` beside it (ADR 0294 decision 14).
 * Boundary: route declaration only; no data loading.
 * Runtime: browser
 * Governing contract: ADR 0294 (decisions 14 and 16, rule R7); ADR 0302 (decision 5); STA-3747.
 */
import { Route } from "@stackra/navigation";

/** The RecordPager page, at `/record-pager`. */
export class RecordPagerRoute extends Route({ path: "/record-pager" }) {}
