/**
 * Stackra file contract:
 * Purpose: `DataAction`, one action of `runway data` (ADR 0544 decision 8).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 4, 7, 8, 9, 11, 12; proposed, STA-3616); ADR 0473 (decision 3); ADR 0542
 *                     (decision 3); ADR 0173.
 */
import type { DATA_ACTIONS } from "#node/constants/data-actions.constant";

/** One of the actions `runway data` runs, from the DATA_ACTIONS list. */
export type DataAction = (typeof DATA_ACTIONS)[number];
