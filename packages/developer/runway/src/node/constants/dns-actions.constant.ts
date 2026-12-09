/**
 * Stackra file contract:
 * Purpose: `DNS_ACTIONS`, the actions of `runway dns` (STA-3856): `plan` (every record and rule diffed with Cloudflare,
 *          nothing written), `apply` (the plan, written in order; refused whole when any line is `refuse`), `drift`
 *          (exits 1 when anything differs) and `status` (one row per declared hostname).
 * Boundary: a frozen tuple; `DnsAction` is its element type.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0352 (decision 6: plan before apply).
 */

/** The actions of `runway dns`. */
export const DNS_ACTIONS = Object.freeze(["plan", "apply", "drift", "status"] as const);
