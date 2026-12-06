/**
 * Stackra file contract:
 * Purpose: `resolveWorkerEnv`, the env a Workers service boots with: the raw bindings' string values (vars and Worker
 *          secrets) with each Secrets Store ref read (`await binding.get()`) under its env name, and
 *          `STACKRA_ENVIRONMENT` set from the options when given.
 * Boundary: runs once per isolate, before `bootApp`. Binding objects (KV, Queues, Hyperdrive, R2, Durable Objects) stay
 *           in the raw bindings and are read by their drivers through config, not copied here. A missing Secrets
 *           Store binding is an error naming the binding, never the value; a value is never logged.
 * Runtime: worker
 * Governing contract: ADR 0542 (consequences: Secrets Store or Worker secrets); ADR 0173.
 */
import type { WorkerSecretRef } from "#worker/types/worker-secret-ref.type";

/**
 * The boot env of `bindings`.
 *
 * @throws Error always, until lane `router` (STA-3397) fills it.
 * @example
 * const env = await resolveWorkerEnv(bindings, [{ name: "STACKRA_EDGE_SIGNING_KEYS", binding: "EDGE_KEYS" }]);
 */
export function resolveWorkerEnv(
  _bindings: Readonly<Record<string, unknown>>,
  _secrets: readonly WorkerSecretRef[],
  _environment?: string,
): Promise<Readonly<Record<string, string>>> {
  throw new Error("not implemented in contract: resolveWorkerEnv (STA-3397, lane router)");
}
