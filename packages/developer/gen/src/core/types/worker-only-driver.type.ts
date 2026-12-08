/**
 * Stackra file contract:
 * Purpose: `WorkerOnlyDriver`, the one driver a port runs on in a Cloudflare Worker (`WorkerPortGap.workers`): its name,
 *          and the config field naming the secret it reads with that field's default, when it reads one, so gen can
 *          check that each Workers environment selects the driver and puts the secret in the Secrets Store.
 * Boundary: a type only. Names and config fields only, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5); ADR 0188 (amendment of 2026-12-08).
 */

/** The driver a port must take on Workers, and the secret it reads. */
export interface WorkerOnlyDriver {
  /** The driver name (`secret`). */
  readonly driver: string;
  /**
   * The secret the driver reads by name: the field of the port's config that names it (beside the selecting field,
   * `rootKeysSecret`) and the name it defaults to (`STACKRA_TENANT_ROOT_KEYS`).
   */
  readonly secret?: { readonly field: string; readonly fallback: string } | undefined;
}
