/**
 * Stackra file contract:
 * Purpose: `devScopeIdOf(userId)`, the workspace's dev scope id (STA-2829): the `scp_` id of the node a service's
 *          `stackra dev` boot adds under its scope root (the dev tenant), which `stackra dev token` acts in by default
 *          and `devIssuerEnv` names in the dev key set. It is the seeded dev user's id under the `scp_` prefix.
 * Boundary: pure. Derived, never stored, so every `stackra dev` process and every `stackra dev token` agree on it with
 *           no write to `.stackra/dev-issuer.json` (several services started at once would otherwise race to add
 *           one), and a workspace made before the dev scope existed needs no upgrade. A new dev sign-in (a new user)
 *           makes a new dev scope. The id is a public id, never a secret.
 * Runtime: node
 * Governing contract: ADR 0206 (amendment of 2026-11-26: the dev issuer); ADR 0135 (public ids); STA-2829.
 */

/**
 * The dev scope id of the workspace whose seeded dev user is `userId`.
 *
 * @param userId - the seeded dev user's `usr_` id, from `ensureDevIssuer`.
 * @example
 * devScopeIdOf("usr_01j9z3k4m5n6p7q8r9s0t1v2w3"); // "scp_01j9z3k4m5n6p7q8r9s0t1v2w3"
 */
export function devScopeIdOf(userId: string): string {
  return `scp_${userId.slice(userId.indexOf("_") + 1)}`;
}
