/**
 * Stackra file contract:
 * Purpose: `resolveWorkerEnv`, the env a Workers service boots with: the raw bindings' string values (vars and Worker
 *          secrets) with each Secrets Store ref read (`await binding.get()`) under its env name, and
 *          `STACKRA_ENVIRONMENT` set from the options when given.
 * Boundary: runs once per isolate, before `bootApp`. Binding objects (KV, Queues, Hyperdrive, R2, Durable Objects,
 *           version metadata) stay in the raw bindings and are read by their drivers through config, not copied here;
 *           a var that is not a string (a JSON var) is left out too, since the config layer reads strings. The refs are
 *           read in parallel. A missing, malformed or failing Secrets Store binding is a `WorkerSecretMissingError`
 *           naming the binding and the env name, never the value; nothing here logs. A ref wins over a plain binding of
 *           the same env name, and the options' environment wins over a `STACKRA_ENVIRONMENT` binding. The answer is
 *           frozen, so no later code can add a value to the isolate's env.
 * Runtime: worker
 * Governing contract: ADR 0542 (consequences: Secrets Store or Worker secrets); ADR 0173.
 */
import { ENVIRONMENT_VARIABLE } from "@stackra/config";

import { WorkerSecretMissingError } from "#worker/errors/worker-secret-missing.error";
import type { WorkerSecretRef } from "#worker/types/worker-secret-ref.type";

/** A Secrets Store binding as the runtime hands it: an object whose `get()` resolves the secret's value. */
interface SecretsStoreBinding {
  get: () => Promise<unknown>;
}

/** Whether `value` looks like a Secrets Store binding. */
function isSecretsStoreBinding(value: unknown): value is SecretsStoreBinding {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { get?: unknown }).get === "function"
  );
}

/** The value of one ref, or a `WorkerSecretMissingError` naming its binding. */
async function readRef(
  bindings: Readonly<Record<string, unknown>>,
  ref: WorkerSecretRef,
): Promise<readonly [string, string]> {
  const binding = bindings[ref.binding];
  if (!isSecretsStoreBinding(binding))
    throw new WorkerSecretMissingError(
      ref.binding,
      ref.name,
      binding === undefined ? "is not bound" : "is not a Secrets Store binding",
    );
  let value: unknown;
  try {
    value = await binding.get();
  } catch (error) {
    throw new WorkerSecretMissingError(ref.binding, ref.name, "could not be read", {
      cause: error,
    });
  }
  if (typeof value !== "string" || value === "")
    throw new WorkerSecretMissingError(ref.binding, ref.name, "answered no value");
  return [ref.name, value];
}

/**
 * The boot env of `bindings`.
 *
 * @param bindings - the raw bindings the runtime handed the first invocation.
 * @param secrets - the Secrets Store refs of the generated entry (env name and binding).
 * @param environment - the environment name the entry fixes, when it fixes one.
 * @throws WorkerSecretMissingError when a ref's binding is absent, not a Secrets Store binding, fails or is empty.
 * @example
 * const env = await resolveWorkerEnv(bindings, [{ name: "STACKRA_EDGE_SIGNING_KEYS", binding: "EDGE_KEYS" }]);
 */
export async function resolveWorkerEnv(
  bindings: Readonly<Record<string, unknown>>,
  secrets: readonly WorkerSecretRef[],
  environment?: string,
): Promise<Readonly<Record<string, string>>> {
  const env: Record<string, string> = {};
  for (const [name, value] of Object.entries(bindings))
    if (typeof value === "string") env[name] = value;
  for (const [name, value] of await Promise.all(secrets.map((ref) => readRef(bindings, ref))))
    env[name] = value;
  if (environment !== undefined && environment !== "") env[ENVIRONMENT_VARIABLE] = environment;
  return Object.freeze(env);
}
