/**
 * Stackra file contract:
 * Purpose: `readHyperdriveBinding(name)`, the Hyperdrive binding the configuration names, checked: what the Hyperdrive
 *          driver reads its connection string from at connect and again at every invocation.
 * Boundary: reads through `workerBinding` (the Worker's `env`), so tests mock that file. A missing binding, or one that
 *           is not a Hyperdrive binding, is a `TypeError` naming the binding and the config key, never the connection
 *           string, which carries a credential and is never logged.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 3 and 5: configuration names the binding).
 */
import { workerBinding } from "#worker/functions/worker-binding.function";
import type { HyperdriveBinding } from "#worker/types/hyperdrive-binding.type";

/**
 * The Hyperdrive binding named `name`.
 *
 * @throws TypeError when the Worker has no such binding or it has no connection string.
 * @example
 * const { connectionString } = readHyperdriveBinding(config.hyperdrive.binding);
 */
export function readHyperdriveBinding(name: string): HyperdriveBinding {
  const bound = workerBinding(name) as { readonly connectionString?: unknown } | undefined;
  const connectionString = bound?.connectionString;
  if (typeof connectionString !== "string" || connectionString === "")
    throw new TypeError(
      `The hyperdrive database needs the Hyperdrive binding "${name}" (database.hyperdrive.binding): the Worker has ${bound === undefined || bound === null ? "no such binding" : "a binding by that name that is not Hyperdrive"}`,
    );
  return { connectionString };
}
