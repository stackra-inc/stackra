/**
 * Stackra file contract:
 * Purpose: `DATA_CLUSTERS_FOLDER`, where `runway data` looks for cluster files when the command does not say, relative
 *          to the repository root (ADR 0544 decision 5).
 * Boundary: data only.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 5, 6; proposed, STA-3616).
 */
/** Where cluster files live when the command does not say (relative to the repository root). */
export const DATA_CLUSTERS_FOLDER = "data";
