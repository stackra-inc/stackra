/**
 * Stackra file contract:
 * Purpose: `workerBinding`, the Worker binding of a name: what the `cloudflare_containers` driver reads its sandbox
 *          namespace and snapshot bucket from, by the names its configuration gives.
 * Boundary: reads `env` from the runtime module `cloudflare:workers`, so it runs in a Worker only; tests mock this
 *           file. A binding is never named by a literal in a driver: the name comes from config (ADR 0542).
 * Runtime: worker
 * Governing contract: ADR 0284 (Workers members); ADR 0542.
 */
import { env } from "cloudflare:workers";

/**
 * The binding named `name`, or `undefined` when the Worker has none.
 *
 * @example
 * const bound = workerBinding(config.cloudflare.binding);
 */
export function workerBinding(name: string): unknown {
  return Reflect.get(env, name);
}
