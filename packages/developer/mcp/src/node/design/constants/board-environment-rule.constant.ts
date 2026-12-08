/**
 * Stackra file contract:
 * Purpose: `BOARD_ENVIRONMENT_RULE`, the rule id of a board check finding that says the check could not run (the
 *          project's compiler is missing or did not finish, no icon names could be read), not that a board is wrong.
 *          It is an error, so a report that holds one is never `ok`; callers that must not block on a broken
 *          environment match this id, never the message.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** The rule id of an environment finding. */
export const BOARD_ENVIRONMENT_RULE = "environment";
