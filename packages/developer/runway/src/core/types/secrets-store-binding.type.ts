/**
 * Stackra file contract:
 * Purpose: `SecretsStoreBinding`, one Secrets Store secret a Worker member binds in one environment, as
 *          `secretsStoreNamesOf` resolves it: the binding the code reads, the store secret name with `{environment}`
 *          replaced and any per-environment override applied, and the runway path that set the name (so a refusal
 *          names the line to change: the shared map or the environment's override).
 * Boundary: type only; names, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); ADR 0173 (names in git, values never); STA-3796.
 */

/** One store secret of one member in one environment. */
export type SecretsStoreBinding = {
  /** The binding the Worker reads (`STRIPE_SECRET_KEY`). */
  readonly binding: string;
  /** The store secret name in this environment (`billing_production_stripe_secret_key`). */
  readonly name: string;
  /**
   * The runway.yaml path that set the name: `targets.cloudflare-workers.members.<key>.service.secretsStore.secrets.<B>`,
   * or `….secretsStore.environments.<env>.secrets.<B>` when the environment overrides it.
   */
  readonly path: string;
};
