/**
 * Stackra file contract:
 * Purpose: `requirementsGateMissingOf(stores)`, the refusal message of a white-label build under a scope's own store
 *          account when the job was given no Requirements Center gate (the build fails closed).
 * Boundary: pure; builds a string only. The wording lives here and in `requirementsRefusalOf`, nowhere else, so the
 *           mobile job and its tests read one source.
 * Runtime: node
 * Governing contract: ADR 0545 (open question 3); STA-3735.
 */

/**
 * The message naming each store that needs the gate and telling the caller to pass `requirements`.
 *
 * @param stores - the stores published under the scope's own account, in order.
 * @example
 * requirementsGateMissingOf(["app_store"]);
 * // "A white-label build under the scope's own app_store account needs the Requirements Center gate: pass `requirements`"
 */
export function requirementsGateMissingOf(stores: readonly string[]): string {
  return `A white-label build under the scope's own ${stores.join(" and ")} account needs the Requirements Center gate: pass \`requirements\``;
}
