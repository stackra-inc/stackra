/**
 * Stackra file contract:
 * Purpose: `NOT_IN_REGISTRY`, the mark every design tool result carries for a documented part that has no showcase
 *          registry entry, so an agent still finds it (ApprovalCard) and knows its description is absent, not empty.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** The mark of an unregistered part. */
export const NOT_IN_REGISTRY = "not in the registry";
