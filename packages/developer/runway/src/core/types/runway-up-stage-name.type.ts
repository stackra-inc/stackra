/**
 * Stackra file contract:
 * Purpose: `RunwayUpStageName`, the name of one stage of `runway up` (STA-3856), as `--from` and `--only` take it and
 *          the resume file keys it.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { RUNWAY_UP_STAGE_NAMES } from "#core/constants/runway-up-stage-names.constant";

/** One stage name (`runner`, `vault`, …, `smoke`). */
export type RunwayUpStageName = (typeof RUNWAY_UP_STAGE_NAMES)[number];
