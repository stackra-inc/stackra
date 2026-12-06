/**
 * Stackra file contract:
 * Purpose: `WorkerSecretMissingError`, what `resolveWorkerEnv` throws when a Secrets Store ref of the generated entry
 *          cannot be read: the binding is absent, is not a Secrets Store binding (no `get()`), its `get()` failed, or
 *          it answered something other than a string.
 * Boundary: a plain `Error`, not a refusal: it fails the isolate's boot, which the Workers service runtime reports and
 *           answers with the `internal` envelope, and the next invocation retries. It names the binding and the env
 *           name only, never a value, so it is safe to log and report.
 * Runtime: worker
 * Governing contract: ADR 0542 (consequences: Secrets Store or Worker secrets); ADR 0173 (secrets by name, never
 *                     logged); ADR 0232 (decision 8: report once).
 */

/**
 * A Secrets Store binding the service needs could not be read.
 *
 * @example
 * throw new WorkerSecretMissingError("EDGE_KEYS", "STACKRA_EDGE_SIGNING_KEYS", "is not bound");
 */
export class WorkerSecretMissingError extends Error {
  /** The Secrets Store binding name (`secrets_store_secrets[].binding`). */
  readonly binding: string;

  /** The env name the config layer reads the secret as. */
  readonly secret: string;

  /**
   * @param binding - the binding that failed.
   * @param secret - the env name it was to fill.
   * @param reason - why, in words that hold no value (`is not bound`, `answered no string`).
   * @param options - the underlying failure, kept as `cause` (a binding's own error never carries the value).
   */
  constructor(binding: string, secret: string, reason: string, options?: ErrorOptions) {
    super(`the Secrets Store binding ${binding} for ${secret} ${reason}`, options);
    this.name = "WorkerSecretMissingError";
    this.binding = binding;
    this.secret = secret;
  }
}
