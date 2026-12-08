/**
 * Stackra file contract:
 * Purpose: `DATA_ACTIONS`, the actions of `runway data` (ADR 0544 decision 8).
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 4, 7, 8, 9, 11, 12; proposed, STA-3616); ADR 0473 (decision 3); ADR 0542
 *                     (decision 3); ADR 0173.
 */
/** The actions of `runway data`. */
export const DATA_ACTIONS = Object.freeze([
  "plan",
  "apply",
  "drift",
  "status",
  "render",
  "import",
  "rotate",
  "archive",
  "drop",
  "migrate",
  "seed",
  "switchover",
  "failover-plan",
  "drill",
  "restore-plan",
] as const);
